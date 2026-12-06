-- ERP attendance, flexible hours: clocking in and out from a phone with fewer steps,
-- and asking for a missed clock-out to be filled in. Agreed rules (December 2026):
--
-- * Hours are flexible. There is no start time and nobody is late; what counts is
--   that each day has a clock-in and a clock-out.
-- * The phone's location is checked against the work areas (pf_work_area). Inside an
--   area one tap is enough. Outside an area, or when the phone gives no location, a
--   photo is asked for as well. Outside is recorded and flagged, never refused.
-- * A clock-out that was missed is flagged. The person asks for the time they left
--   from their phone; HR staff or an ERP admin approves or rejects it. They can still
--   correct any record directly, with a reason.
--
-- Run manually in the Supabase SQL editor after pf-hr.sql. Safe to run again.
-- It replaces pf_clock_in, pf_clock_out and pf_attendance_correct from pf-hr.sql, so
-- whenever pf-hr.sql is run again, run this file again after it.

-- 1. Clocking in and out: a photo only when the location does not show the work site --

-- The photo, when one is needed or given. Needed when the location is outside every
-- area or cannot be told. The hint lets the page ask for a photo and try again.
create or replace function public.pf_check_photo_if_needed(me uuid, path text, within boolean)
returns void
language plpgsql immutable
as $$
begin
  if coalesce(path, '') = '' then
    if within is distinct from true then
      raise exception 'A photo is required when clocking in away from the work site or without a location'
        using hint = 'photo_required';
    end if;
    return;
  end if;
  if split_part(path, '/', 1) <> me::text then
    raise exception 'The photo does not belong to this account';
  end if;
end;
$$;

-- The time is the server's, never the phone's.
create or replace function public.pf_clock_in(at_lat numeric, at_lng numeric, accuracy numeric, photo text, new_note text default '')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := public.pf_my_person_id();
  the_shift public.pf_shift;
  within boolean;
  saved uuid;
begin
  if me is null then
    raise exception 'Your account is not in the people records yet. Contact HR staff.';
  end if;
  if not exists (select 1 from public.pf_attendance_consent c where c.person_id = me and c.withdrawn_at is null) then
    raise exception 'Agree to the use of location and photo for clocking in first';
  end if;
  update public.pf_attendance a set missed_out = true
   where a.person_id = me and a.clock_out is null and not a.missed_out
     and (a.clock_in at time zone 'Asia/Jakarta')::date < public.pf_today();
  if exists (select 1 from public.pf_attendance a where a.person_id = me and a.clock_out is null and not a.missed_out) then
    raise exception 'You have already clocked in. Clock out first.';
  end if;
  -- A shift is kept only to know the area it names; it does not set any hours.
  select s.* into the_shift from public.pf_shift s
   where s.person_id = me and s.work_date = public.pf_today()
     and not exists (select 1 from public.pf_attendance x where x.shift_id = s.id)
   order by s.start_at limit 1;
  within := public.pf_within_area(the_shift.area_id, at_lat, at_lng, accuracy);
  perform public.pf_check_photo_if_needed(me, photo, within);
  insert into public.pf_attendance (person_id, shift_id, clock_in, in_lat, in_lng, in_accuracy_m, in_photo_path, in_within_area, note)
  values (me, the_shift.id, now(), at_lat, at_lng, accuracy, nullif(photo, ''), within, trim(coalesce(new_note, '')))
  returning id into saved;
  return saved;
end;
$$;

create or replace function public.pf_clock_out(at_lat numeric, at_lng numeric, accuracy numeric, photo text, new_note text default '')
returns void
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := public.pf_my_person_id();
  the_row public.pf_attendance;
  area uuid;
  within boolean;
begin
  if me is null then
    raise exception 'Your account is not in the people records yet. Contact HR staff.';
  end if;
  -- One left open on an earlier day is not closed with today's time: it waits for a request.
  update public.pf_attendance a set missed_out = true
   where a.person_id = me and a.clock_out is null and not a.missed_out
     and (a.clock_in at time zone 'Asia/Jakarta')::date < public.pf_today();
  select * into the_row from public.pf_attendance a where a.person_id = me and a.clock_out is null and not a.missed_out for update;
  if not found then
    raise exception 'No clock-in yet';
  end if;
  select s.area_id into area from public.pf_shift s where s.id = the_row.shift_id;
  within := public.pf_within_area(area, at_lat, at_lng, accuracy);
  perform public.pf_check_photo_if_needed(me, photo, within);
  update public.pf_attendance a
     set clock_out = now(), out_lat = at_lat, out_lng = at_lng, out_accuracy_m = accuracy, out_photo_path = nullif(photo, ''),
         out_within_area = within,
         note = trim(concat_ws(' ', nullif(a.note, ''), nullif(trim(coalesce(new_note, '')), '')))
   where a.id = the_row.id;
end;
$$;

-- 2. Asking for a missed clock-out -------------------------------------------------

create table if not exists public.pf_clockout_request (
  id            uuid primary key default gen_random_uuid(),
  attendance_id uuid not null references public.pf_attendance (id) on delete cascade,
  person_id     uuid not null references public.pf_person (id) on delete restrict,
  requested_out timestamptz not null,
  reason        text not null default '',
  status        text not null default 'diajukan' check (status in ('diajukan', 'disetujui', 'ditolak', 'batal')),
  decided_by    uuid references auth.users (id) on delete set null,
  decided_at    timestamptz,
  decide_note   text not null default '',
  created_at    timestamptz not null default now()
);
create index if not exists pf_clockout_request_person_idx on public.pf_clockout_request (person_id, created_at desc);
create unique index if not exists pf_clockout_request_one_waiting on public.pf_clockout_request (attendance_id) where status = 'diajukan';

alter table public.pf_clockout_request enable row level security;
revoke insert, update, delete, truncate on public.pf_clockout_request from public, anon, authenticated;
drop policy if exists "pf_clockout_request_read" on public.pf_clockout_request;
create policy "pf_clockout_request_read" on public.pf_clockout_request for select to authenticated
  using (person_id = public.pf_my_person_id() or public.pf_can_read_people());

create or replace view public.pf_clockout_request_overview with (security_invoker = true) as
select
  r.id, r.attendance_id, r.person_id, r.requested_out, r.reason, r.status, r.decide_note, r.decided_at, r.created_at,
  p.full_name,
  a.clock_in,
  (a.clock_in at time zone 'Asia/Jakarta')::date as work_date
from public.pf_clockout_request r
join public.pf_person p on p.id = r.person_id
join public.pf_attendance a on a.id = r.attendance_id;

revoke all on public.pf_clockout_request_overview from anon;
grant select on public.pf_clockout_request_overview to authenticated;

-- Only for one's own record that was left open on an earlier day. Today's is closed by clocking out.
create or replace function public.pf_clockout_request_submit(attendance uuid, went timestamptz, why text default '')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := public.pf_my_person_id();
  the_row public.pf_attendance;
  saved uuid;
begin
  if me is null then
    raise exception 'Your account is not in the people records yet. Contact HR staff.';
  end if;
  select * into the_row from public.pf_attendance a where a.id = attendance and a.person_id = me for update;
  if not found then
    raise exception 'Attendance record not found';
  end if;
  if the_row.clock_out is not null then
    raise exception 'This record already has a clock-out time';
  end if;
  if not the_row.missed_out and (the_row.clock_in at time zone 'Asia/Jakarta')::date >= public.pf_today() then
    raise exception 'Clock out with the button for today''s record';
  end if;
  if went is null or went <= the_row.clock_in then
    raise exception 'The clock-out time must be after the clock-in time';
  end if;
  if went > now() then
    raise exception 'The clock-out time cannot be in the future';
  end if;
  if went > the_row.clock_in + interval '24 hours' then
    raise exception 'The clock-out time must be within 24 hours of clocking in';
  end if;
  if exists (select 1 from public.pf_clockout_request r where r.attendance_id = attendance and r.status = 'diajukan') then
    raise exception 'A request for this day is already waiting';
  end if;
  update public.pf_attendance a set missed_out = true where a.id = attendance;
  insert into public.pf_clockout_request (attendance_id, person_id, requested_out, reason)
  values (attendance, me, went, trim(coalesce(why, '')))
  returning id into saved;
  return saved;
end;
$$;

create or replace function public.pf_clockout_request_cancel(request uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.pf_clockout_request r set status = 'batal'
   where r.id = request and r.status = 'diajukan' and (r.person_id = public.pf_my_person_id() or public.pf_can_manage_people());
  if not found then
    raise exception 'This request cannot be cancelled';
  end if;
end;
$$;

create or replace function public.pf_clockout_request_decide(request uuid, approve boolean, note text default '')
returns void
language plpgsql security definer set search_path = public
as $$
declare
  the_request public.pf_clockout_request;
begin
  perform public.pf_require(public.pf_can_manage_people());
  select * into the_request from public.pf_clockout_request r where r.id = request for update;
  if not found or the_request.status <> 'diajukan' then
    raise exception 'Request not found or already decided';
  end if;
  if the_request.person_id = public.pf_my_person_id() then
    raise exception 'Your own request must be decided by someone else';
  end if;
  if not approve and coalesce(trim(note), '') = '' then
    raise exception 'Write the reason for rejecting';
  end if;
  if approve then
    update public.pf_attendance a
       set clock_out = the_request.requested_out, missed_out = false,
           note = trim(concat_ws(' · ', nullif(a.note, ''), 'Jam pulang diajukan' || coalesce(': ' || nullif(the_request.reason, ''), '')))
     where a.id = the_request.attendance_id and a.clock_out is null;
    if not found then
      raise exception 'This record already has a clock-out time';
    end if;
  end if;
  update public.pf_clockout_request r
     set status = case when approve then 'disetujui' else 'ditolak' end, decided_by = auth.uid(), decided_at = now(), decide_note = trim(coalesce(note, ''))
   where r.id = request;
end;
$$;

-- A direct correction by HR staff also settles a request still waiting for that day.
create or replace function public.pf_attendance_correct(attendance uuid, came timestamptz, went timestamptz, why text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.pf_require(public.pf_can_manage_people());
  if coalesce(trim(why), '') = '' then
    raise exception 'A reason for the correction is required';
  end if;
  if came is null or (went is not null and went < came) then
    raise exception 'The clock-out time is before the clock-in time';
  end if;
  update public.pf_attendance a
     set clock_in = came, clock_out = went, missed_out = (went is null and a.missed_out),
         note = trim(concat_ws(' · ', nullif(a.note, ''), 'Dikoreksi: ' || trim(why)))
   where a.id = attendance;
  if not found then
    raise exception 'Attendance record not found';
  end if;
  if went is not null then
    update public.pf_clockout_request r
       set status = 'batal', decided_by = auth.uid(), decided_at = now(), decide_note = 'Dikoreksi langsung'
     where r.attendance_id = attendance and r.status = 'diajukan';
  end if;
end;
$$;

-- 3. Who may call what ---------------------------------------------------------------

revoke all on function public.pf_check_photo_if_needed(uuid, text, boolean) from public, anon, authenticated;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'pf_clock_in(numeric, numeric, numeric, text, text)',
    'pf_clock_out(numeric, numeric, numeric, text, text)',
    'pf_attendance_correct(uuid, timestamptz, timestamptz, text)',
    'pf_clockout_request_submit(uuid, timestamptz, text)',
    'pf_clockout_request_cancel(uuid)',
    'pf_clockout_request_decide(uuid, boolean, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

-- 4. Audit: a request holds a time and a reason, no coordinates ---------------------

drop trigger if exists pf_audit on public.pf_clockout_request;
create trigger pf_audit after insert or update or delete on public.pf_clockout_request
  for each row execute function public.pf_audit();
