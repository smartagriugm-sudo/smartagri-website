-- After-hours alarms: an alarm rule may speak only outside working hours, in
-- Jakarta time. Made for the CCTV people count ('orang', see pf-presence.sql): a
-- person seen in the grow room or the control room at night or on the weekend
-- opens a warning on the Alarms page (/erp/alarms). Inside working hours the same
-- rule stays quiet, and an alarm raised at night closes when the day starts.
--
-- Run manually in the Supabase SQL editor after pf-presence.sql, and before the
-- ERP version that edits working hours goes live. Safe to run again.
-- pf-monitoring.sql carries the same changes, so running it again keeps them.

-- 1. Working hours on each rule --------------------------------------------------

-- A rule may speak only outside working hours (Asia/Jakarta), such as people seen
-- by a camera at night. Days are ISO weekdays: 1 is Monday, 7 is Sunday.
alter table public.pf_alarm_rule
  add column if not exists off_hours_only boolean not null default false,
  add column if not exists work_start time not null default '07:00',
  add column if not exists work_end time not null default '17:00',
  add column if not exists work_days smallint[] not null default '{1,2,3,4,5}';
alter table public.pf_alarm_rule drop constraint if exists pf_alarm_rule_work_hours_check;
alter table public.pf_alarm_rule add constraint pf_alarm_rule_work_hours_check
  check (work_start < work_end and work_days <@ '{1,2,3,4,5,6,7}'::smallint[]);

-- 2. Judging a reading -------------------------------------------------------------

-- Whether a moment falls in the rule's working hours, in Jakarta time.
create or replace function public.pf_alarm_in_work_hours(rule public.pf_alarm_rule, at_ts timestamptz)
returns boolean
language sql
stable
as $$
  select extract(isodow from (at_ts at time zone 'Asia/Jakarta'))::smallint = any (rule.work_days)
     and (at_ts at time zone 'Asia/Jakarta')::time >= rule.work_start
     and (at_ts at time zone 'Asia/Jakarta')::time < rule.work_end;
$$;

-- One new reading against its rule. Called only for a reading newer than any before.
-- Inside working hours an off-hours rule counts every reading as fine, so an alarm
-- raised at night closes when the day starts.
create or replace function public.pf_alarm_evaluate(asset uuid, place uuid, metric_key text, at_ts timestamptz, reading numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  rule public.pf_alarm_rule;
  level_now text;
  began timestamptz;
begin
  select * into rule from public.pf_alarm_rule r where r.location_id = place and r.metric = metric_key and r.active;
  if not found then
    return;
  end if;
  level_now := case
    when rule.off_hours_only and public.pf_alarm_in_work_hours(rule, at_ts) then null
    else public.pf_alarm_level(rule, reading)
  end;
  if level_now is null then
    delete from public.pf_alarm_watch w where w.rule_id = rule.id and w.asset_id = asset;
    update public.pf_alarm a set closed_at = at_ts where a.rule_id = rule.id and a.asset_id = asset and a.closed_at is null;
    return;
  end if;
  insert into public.pf_alarm_watch (rule_id, asset_id, since) values (rule.id, asset, at_ts)
  on conflict (rule_id, asset_id) do nothing;
  select w.since into began from public.pf_alarm_watch w where w.rule_id = rule.id and w.asset_id = asset;
  if at_ts - began < make_interval(secs => rule.delay_s) then
    return;
  end if;
  -- An open alarm climbs to critical but does not fall back; closing it is what ends it.
  insert into public.pf_alarm (rule_id, asset_id, metric, level, value, opened_at)
  values (rule.id, asset, metric_key, level_now, reading, at_ts)
  on conflict (rule_id, asset_id) where closed_at is null do update
    set value = excluded.value,
        level = case when excluded.level = 'kritis' then 'kritis' else public.pf_alarm.level end;
end;
$$;

-- 3. Saving a rule -----------------------------------------------------------------

-- The earlier form, without working hours, would make calls ambiguous.
drop function if exists public.pf_alarm_rule_save(uuid, text, numeric, numeric, numeric, numeric, integer, boolean);

create or replace function public.pf_alarm_rule_save(place uuid, metric_key text, warn_lo numeric, warn_hi numeric, crit_lo numeric, crit_hi numeric, wait_s integer, is_active boolean default true,
  off_hours boolean default false, day_start time default '07:00', day_end time default '17:00', days smallint[] default '{1,2,3,4,5}')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  saved uuid;
begin
  if not (public.pf_can_maintain() or public.pf_can_manage_production()) then
    raise exception 'Your account does not have permission for this.' using errcode = '42501';
  end if;
  perform public.pf_asset_place_ok(place);
  if coalesce(warn_lo, warn_hi, crit_lo, crit_hi) is null then
    raise exception 'Fill in at least one limit';
  end if;
  if warn_lo > warn_hi or crit_lo > crit_hi or crit_lo > warn_lo or crit_hi < warn_hi then
    raise exception 'Limits are out of order: critical must be outside warning, and lower below upper';
  end if;
  if coalesce(off_hours, false) and (day_start is null or day_end is null or day_start >= day_end) then
    raise exception 'Working hours must start before they end';
  end if;
  if coalesce(off_hours, false) and coalesce(cardinality(days), 0) = 0 then
    raise exception 'Choose at least one working day';
  end if;
  insert into public.pf_alarm_rule as r (location_id, metric, warn_low, warn_high, crit_low, crit_high, delay_s, active, off_hours_only, work_start, work_end, work_days)
  values (place, metric_key, warn_lo, warn_hi, crit_lo, crit_hi, coalesce(wait_s, 300), coalesce(is_active, true),
          coalesce(off_hours, false), coalesce(day_start, '07:00'), coalesce(day_end, '17:00'), coalesce(days, '{1,2,3,4,5}'))
  on conflict (location_id, metric) do update
    set warn_low = excluded.warn_low, warn_high = excluded.warn_high, crit_low = excluded.crit_low, crit_high = excluded.crit_high,
        delay_s = excluded.delay_s, active = excluded.active, off_hours_only = excluded.off_hours_only,
        work_start = excluded.work_start, work_end = excluded.work_end, work_days = excluded.work_days
  returning r.id into saved;
  -- A rule switched off stops speaking for its open alarms.
  if not coalesce(is_active, true) then
    update public.pf_alarm a set closed_at = now() where a.rule_id = saved and a.closed_at is null;
    delete from public.pf_alarm_watch w where w.rule_id = saved;
  end if;
  return saved;
end;
$$;

revoke all on function public.pf_alarm_in_work_hours(public.pf_alarm_rule, timestamptz) from public, anon, authenticated;
revoke all on function public.pf_alarm_rule_save(uuid, text, numeric, numeric, numeric, numeric, integer, boolean, boolean, time, time, smallint[]) from public, anon;
grant execute on function public.pf_alarm_rule_save(uuid, text, numeric, numeric, numeric, numeric, integer, boolean, boolean, time, time, smallint[]) to authenticated;

-- 4. A rule for each camera ------------------------------------------------------
-- Anyone in view for three minutes in a row outside Monday to Friday, 07:00 to
-- 17:00, raises a warning. Change the hours, days or wait in /erp/alarms. A rule
-- that already exists is left as it is.

insert into public.pf_alarm_rule (location_id, metric, warn_high, delay_s, off_hours_only, work_start, work_end, work_days)
select l.id, 'orang', 0, 120, true, '07:00', '17:00', '{1,2,3,4,5}'
  from public.pf_location l where l.code in ('PF01', 'CR01')
on conflict (location_id, metric) do nothing;
