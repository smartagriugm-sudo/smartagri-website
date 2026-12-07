-- ERP presence history: how many people the CCTV cameras count, kept as sensor
-- readings. Each camera is a device (pf_asset, kind 'kamera') with one metric,
-- 'orang'. Person detection on the Raspberry Pi bridge (docs/setup/cctv/raspi/
-- deteksi.py) sends the most people it saw in each minute through POST
-- /api/pf/ingest with the camera's own token, like any sensor
-- (docs/erp-plant-factory/API-SENSOR.md). Only numbers: no picture, no identity.
--
-- Run manually in the Supabase SQL editor after pf-monitoring.sql. Safe to run
-- again. pf-monitoring.sql already carries the same two changes in section 1, so
-- running it again later keeps them.

-- 1. A camera is a kind of device, and 'orang' and 'kamera_online' kinds of reading

alter table public.pf_asset drop constraint if exists pf_asset_kind_check;
alter table public.pf_asset add constraint pf_asset_kind_check check (kind in ('iklim', 'nutrisi', 'kamera'));

create or replace function public.pf_metric_plausible(metric_key text, reading numeric)
returns boolean
language sql
immutable
as $$
  select case metric_key
    when 'suhu' then reading between -10 and 60
    when 'rh' then reading between 0 and 100
    when 'vpd' then reading between 0 and 10
    when 'co2' then reading between 0 and 10000
    when 'cahaya' then reading between 0 and 200000
    when 'ph' then reading between 0 and 14
    when 'ec' then reading between 0 and 20
    when 'do' then reading between 0 and 30
    when 'suhu_larutan' then reading between 0 and 60
    when 'orang' then reading between 0 and 50 and reading = trunc(reading)
    when 'kamera_online' then reading in (0, 1)
    else false
  end;
$$;

-- 2. The control room, where the second camera hangs --------------------------

insert into public.pf_location (parent_id, level, code, name)
select s.id, 'room', 'CR01', 'Control room' from public.pf_location s where s.code = 'SARC'
on conflict (code) do nothing;

-- 3. The two cameras, by the same code as their object in the 3D model --------
-- One reading a minute, so a camera counts as silent after three quiet minutes.
-- Their tokens are made in /erp/perangkat (Buat token) and typed on the Pi with
-- "sudo cctv-kamera token <stream>"; see SETUP-CCTV-RASPI.md.

insert into public.pf_asset (code, name, kind, model, location_id, metrics, interval_s, notes)
select 'CCTV-GROW', 'Grow room camera', 'kamera', 'Bardi IDR-IPC-PTZ', l.id, array['orang'], 60, 'Stream plant_factory on the CCTV bridge'
  from public.pf_location l where l.code = 'PF01'
on conflict (code) do nothing;

insert into public.pf_asset (code, name, kind, model, location_id, metrics, interval_s, notes)
select 'CCTV-CONTROL', 'Control room camera', 'kamera', 'Bardi IDR-IPC-PTZ', l.id, array['orang'], 60, 'Stream control_room on the CCTV bridge'
  from public.pf_location l where l.code = 'CR01'
on conflict (code) do nothing;

-- 4. Whether each camera gives a picture, and an alarm when it does not ---------
-- The CCTV gateway on the Pi checks every camera each minute and sends
-- 'kamera_online' (1 or 0) with the same token as the people count. A camera that
-- gives no picture for three minutes raises a critical alarm, which closes when the
-- picture is back. A bridge that sends nothing shows as "Stopped sending".

update public.pf_asset
   set metrics = array_append(metrics, 'kamera_online')
 where code in ('CCTV-GROW', 'CCTV-CONTROL') and not ('kamera_online' = any (metrics));

insert into public.pf_alarm_rule (location_id, metric, crit_low, delay_s)
select l.id, 'kamera_online', 1, 180
  from public.pf_location l where l.code in ('PF01', 'CR01')
on conflict (location_id, metric) do nothing;
