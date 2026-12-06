-- Removes the dummy Plant Factory records the old seed scripts (pf-demo-seed.sql,
-- pf-booking-demo.sql, both since removed) put in the database, and only those.
-- The demo now builds its records in the browser (web/src/lib/pf/demo/), so run this
-- once, manually in the Supabase SQL editor, as one script. Rows are found by their
-- d0000000 id or by hanging off a row that has one, so real records stay. A batch
-- made in the app from a dummy recipe or seed lot is a trial run and goes too, with
-- its slots, events and harvests; real cost entries and stock moves that pointed at
-- it stay, without the batch. Safe to run again.

begin;
set local statement_timeout = 0;

create or replace function pg_temp.demo(id uuid) returns boolean language sql immutable as $$
  select id::text like 'd0000000-%'
$$;

-- Batches to remove: the dummy ones, and any batch made later in the app from a dummy
-- recipe or a dummy seed lot (a trial run on the dummy data: its seed never existed).
-- Their ids are kept in a setting for this transaction only (no temporary table, which
-- the Supabase SQL editor does not keep visible to the functions below).
select set_config('pf_clean.fake_batch',
  coalesce((select string_agg(id::text, ',') from public.pf_batch
             where pg_temp.demo(id) or pg_temp.demo(recipe_id) or pg_temp.demo(seed_lot_id)), ''), true);
create or replace function pg_temp.fake_ids() returns text[] language sql stable as $$
  select string_to_array(coalesce(current_setting('pf_clean.fake_batch', true), ''), ',')
$$;
create or replace function pg_temp.fake(batch uuid) returns boolean language sql stable as $$
  select batch::text = any (pg_temp.fake_ids())
$$;

-- An active recipe normally cannot be deleted: that guard rests only for this script.
alter table public.pf_recipe disable trigger pf_recipe_guard;
alter table public.pf_recipe_phase disable trigger pf_recipe_phase_guard;

/* Bookings, with their times, invitations and answers. Only when pf-booking.sql has run. */
do $$
begin
  if to_regclass('public.pf_booking') is not null then
    delete from public.pf_booking where id::text like 'd0000000-%';
  end if;
end;
$$;

/* Maintenance and running costs. */
delete from public.pf_work_order where pg_temp.demo(id);
delete from public.pf_maintenance_plan where pg_temp.demo(id);
delete from public.pf_cost_entry where pg_temp.demo(id);
-- A real cost entry once charged to a trial batch stays, without the batch.
update public.pf_cost_entry set batch_id = null where pg_temp.fake(batch_id);
delete from public.pf_labor_rate where pg_temp.demo(id);

/* People. */
delete from public.pf_labor_log where pg_temp.demo(id) or pg_temp.fake(batch_id);
delete from public.pf_attendance where pg_temp.demo(id);
delete from public.pf_attendance_consent where pg_temp.demo(person_id);
delete from public.pf_leave where pg_temp.demo(id);
delete from public.pf_shift where pg_temp.demo(id);
delete from public.pf_contract where pg_temp.demo(id);
delete from public.pf_person where pg_temp.demo(id);
delete from public.pf_work_area where pg_temp.demo(id);

/* Sales. */
delete from public.pf_payment where pg_temp.demo(id);
delete from public.pf_invoice_line where pg_temp.demo(id);
delete from public.pf_invoice where pg_temp.demo(id);
delete from public.pf_so_allocation where pg_temp.demo(id)
   or harvest_lot_id in (select id from public.pf_harvest_lot where pg_temp.fake(batch_id));
delete from public.pf_delivery where pg_temp.demo(id);
delete from public.pf_so_line where pg_temp.demo(id);
delete from public.pf_sales_order where pg_temp.demo(id);
delete from public.pf_tax_rate where pg_temp.demo(id);

/* Sensors. A summary is kept when a real device also reports that metric at that place. */
delete from public.pf_alarm where pg_temp.demo(id);
delete from public.pf_alarm_rule where pg_temp.demo(id);
delete from public.pf_reading_latest where pg_temp.demo(asset_id);
delete from public.pf_sensor_reading where pg_temp.demo(asset_id);
delete from public.pf_reading_hourly h
 where exists (select 1 from public.pf_asset a where pg_temp.demo(a.id) and a.location_id = h.location_id and h.metric = any (a.metrics))
   and not exists (select 1 from public.pf_asset a where not pg_temp.demo(a.id) and a.location_id = h.location_id and h.metric = any (a.metrics));
delete from public.pf_ingest_log where pg_temp.demo(asset_id);
delete from public.pf_calibration where pg_temp.demo(id);
delete from public.pf_asset where pg_temp.demo(id);

/* Batches and the stock they moved. */
delete from public.pf_stock_shortage where pg_temp.fake(batch_id);
delete from public.pf_stock_count_line where pg_temp.demo(id);
delete from public.pf_stock_count where pg_temp.demo(id);
delete from public.pf_harvest_lot where pg_temp.demo(id) or pg_temp.fake(batch_id);
delete from public.pf_batch_event where pg_temp.fake(batch_id);
update public.pf_batch_slot set source_slot_id = null
 where source_slot_id in (select id from public.pf_batch_slot where pg_temp.demo(id) or pg_temp.fake(batch_id));
delete from public.pf_batch_slot where pg_temp.demo(id) or pg_temp.fake(batch_id);
delete from public.pf_stock_move where pg_temp.demo(lot_id) or pg_temp.demo(batch_id);
-- A real lot's history keeps what a trial batch took from it, without the batch.
update public.pf_stock_move set batch_id = null where pg_temp.fake(batch_id);
delete from public.pf_batch where pg_temp.fake(id);

/* Purchases, lots, items, partners. */
delete from public.pf_lot_price where pg_temp.demo(id);
delete from public.pf_stock_lot where pg_temp.demo(id);
delete from public.pf_recipe_material where pg_temp.demo(id);
delete from public.pf_po_line where pg_temp.demo(id);
delete from public.pf_purchase_order where pg_temp.demo(id);
delete from public.pf_item where pg_temp.demo(id);
delete from public.pf_partner where pg_temp.demo(id);

/* Recipes and crops. */
delete from public.pf_recipe_target where recipe_id::text like 'd0000000-%';
delete from public.pf_recipe where pg_temp.demo(id);
delete from public.pf_crop where pg_temp.demo(id);

alter table public.pf_recipe enable trigger pf_recipe_guard;
alter table public.pf_recipe_phase enable trigger pf_recipe_phase_guard;

/* The tier the dummy data marked for cleaning. */
update public.pf_location set slot_status = 'available' where level = 'hole' and code like 'R2-T1-%' and slot_status = 'sanitasi';

/* The audit trail of all the above, so the audit page is back to real events. */
delete from public.pf_audit_log
 where row_id like 'd0000000-%' or new_data ->> 'batch_id' like 'd0000000-%' or old_data ->> 'batch_id' like 'd0000000-%' or new_data ->> 'lot_id' like 'd0000000-%' or old_data ->> 'lot_id' like 'd0000000-%'
    or row_id = any (pg_temp.fake_ids())
    or new_data ->> 'batch_id' = any (pg_temp.fake_ids())
    or old_data ->> 'batch_id' = any (pg_temp.fake_ids());

commit;
