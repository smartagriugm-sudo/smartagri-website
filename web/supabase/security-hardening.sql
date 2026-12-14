-- Security hardening from the December 2026 audit. Run once in the Supabase SQL
-- editor, after every other file in this folder; it is safe to run again.
-- Each section names what it closes. Nothing here deletes data.

-- 1. Knowledge base (rag.sql) -----------------------------------------------------
-- Documents uploaded on /ai/knowledge were readable by anyone with the public anon
-- key. Site content (source 'content') stays public; uploads need a lab member.
-- Members delete their own uploads; an admin deletes any (and re-runs the content
-- import, scripts/ingest.mjs). The uploader is always the caller.

drop policy if exists "read chunks" on public.doc_chunks;
create policy "read chunks" on public.doc_chunks
  for select using (source = 'content' or public.is_lab_member());

drop policy if exists "insert chunks" on public.doc_chunks;
create policy "insert chunks" on public.doc_chunks
  for insert to authenticated
  with check (public.is_lab_member() and (uploaded_by is null or uploaded_by = auth.uid()));

drop policy if exists "delete chunks" on public.doc_chunks;
create policy "delete chunks" on public.doc_chunks
  for delete to authenticated
  using (public.is_lab_admin() or (public.is_lab_member() and uploaded_by = auth.uid()));

-- The search runs as the caller (the AI server now sends the member's own token),
-- so the read policy above applies, and it returns at most 20 rows.
create or replace function public.match_chunks(
  query_embedding vector(1024),
  match_count int default 5
)
returns table (
  id bigint, source text, ref text, title text, url text,
  content text, similarity float
)
language sql
stable
security invoker
set search_path = public
as $$
  select id, source, ref, title, url, content,
         1 - (embedding <=> query_embedding) as similarity
  from public.doc_chunks
  where embedding is not null
  order by embedding <=> query_embedding
  limit least(greatest(match_count, 1), 20)
$$;

revoke execute on function public.match_chunks(vector, int) from public, anon;
grant execute on function public.match_chunks(vector, int) to authenticated;

-- 2. Instrument loans (inventory-loans.sql) ---------------------------------------
-- Any member could mark a loan "paid" or "waived" while returning it. Only an admin
-- may set the payment now (as inventory_set_payment already required); a member's
-- return is always recorded as unpaid when it costs something.

create or replace function public.inventory_return(p_log uuid, p_qty numeric, p_condition text, p_notes text, p_after text, p_payment text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  l public.usage_logs;
  i public.instruments;
  v_cost numeric;
begin
  perform public.inventory_require_member();
  select * into l from public.usage_logs where id = p_log for update;
  select * into i from public.instruments where id = l.instrument_id;
  if not found or l.status <> 'ongoing' then
    raise exception 'This loan is not open.';
  end if;
  if p_after not in ('available', 'maintenance', 'calibration', 'broken') then
    raise exception 'Unknown instrument status.';
  end if;
  if p_qty is not null and p_qty < 0 then
    raise exception 'Quantity cannot be negative.';
  end if;
  if p_payment is not null and p_payment not in ('unpaid', 'paid', 'waived') then
    raise exception 'Unknown payment status.';
  end if;
  v_cost := public.inventory_charge(l.unit_rate, l.rate_type, p_qty, i.min_quantity, i.rate_tiers);
  update public.usage_logs
     set status = 'returned', returned_at = now(), quantity = p_qty, cost = v_cost,
         condition_in = nullif(trim(p_condition), ''), notes = nullif(trim(p_notes), ''),
         payment_status = case when coalesce(v_cost, 0) > 0
                               then coalesce(case when public.is_lab_admin() then p_payment end, 'unpaid') end,
         updated_at = now()
   where id = p_log;
  update public.instruments set status = p_after, updated_at = now() where id = l.instrument_id;
end;
$$;

-- 3. People and attendance (pf-hr.sql, pf-attendance-flex.sql) --------------------
-- a. A suspended or rejected account is no longer anyone's person record, so it can
--    no longer clock in, ask for leave or log hours.
create or replace function public.pf_my_person_id()
returns uuid language sql stable security definer set search_path = public
as $$
  select p.id
    from public.pf_person p
    join public.profiles pr on pr.id = p.profile_id and pr.status = 'active'
   where p.profile_id = auth.uid();
$$;

-- b. HR staff do not write their own attendance or contract: someone else does,
--    as with leave. And nobody moves the account link of their own person record,
--    which would let them decide their own requests.
create or replace function public.pf_attendance_manual(person uuid, came timestamptz, went timestamptz, why text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  the_shift uuid;
  saved uuid;
begin
  perform public.pf_require(public.pf_can_manage_people());
  if person = public.pf_my_person_id() then
    raise exception 'Your own attendance must be recorded by someone else';
  end if;
  if coalesce(trim(why), '') = '' then
    raise exception 'A reason is required';
  end if;
  if came is null or came > now() then
    raise exception 'The clock-in time cannot be in the future';
  end if;
  if went is not null and went < came then
    raise exception 'The clock-out time is before the clock-in time';
  end if;
  select s.id into the_shift from public.pf_shift s
   where s.person_id = person and s.work_date = (came at time zone 'Asia/Jakarta')::date
     and not exists (select 1 from public.pf_attendance x where x.shift_id = s.id)
   order by s.start_at limit 1;
  insert into public.pf_attendance (person_id, shift_id, clock_in, clock_out, source, note, missed_out)
  values (person, the_shift, came, went, 'manual', trim(why), went is null)
  returning id into saved;
  return saved;
end;
$$;

create or replace function public.pf_attendance_correct(attendance uuid, came timestamptz, went timestamptz, why text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.pf_require(public.pf_can_manage_people());
  if (select a.person_id from public.pf_attendance a where a.id = attendance) = public.pf_my_person_id() then
    raise exception 'Your own attendance must be corrected by someone else';
  end if;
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

create or replace function public.pf_contract_save(target uuid, person uuid, new_type text, new_position text, starts date, ends date, rate numeric, basis text, new_notes text default '')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  saved uuid;
begin
  perform public.pf_require(public.pf_has_role(array['staf_sdm']));
  if person = public.pf_my_person_id()
     or (target is not null and (select c.person_id from public.pf_contract c where c.id = target) = public.pf_my_person_id()) then
    raise exception 'Your own contract must be written by someone else';
  end if;
  if starts is null then
    raise exception 'A start date is required';
  end if;
  if ends is not null and ends < starts then
    raise exception 'The end date is before the start date';
  end if;
  if rate is not null and rate < 0 then
    raise exception 'Pay cannot be negative';
  end if;
  if target is null then
    insert into public.pf_contract (person_id, type, position, start_date, end_date, rate_idr, rate_basis, notes)
    values (person, new_type, trim(coalesce(new_position, '')), starts, ends, rate, coalesce(basis, 'bulan'), trim(coalesce(new_notes, '')))
    returning id into saved;
  else
    update public.pf_contract c
       set type = new_type, position = trim(coalesce(new_position, '')), start_date = starts, end_date = ends, rate_idr = rate, rate_basis = coalesce(basis, 'bulan'), notes = trim(coalesce(new_notes, ''))
     where c.id = target
    returning c.id into saved;
    if saved is null then
      raise exception 'Contract not found';
    end if;
  end if;
  return saved;
end;
$$;

create or replace function public.pf_person_save(target uuid, account uuid, new_name text, new_type text, supervisor uuid, new_phone text, joined date, left_day date, new_status text default 'aktif')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  saved uuid;
begin
  perform public.pf_require(public.pf_can_manage_people());
  if coalesce(trim(new_name), '') = '' then
    raise exception 'A name is required';
  end if;
  if target is not null and supervisor = target then
    raise exception 'A person cannot be their own supervisor';
  end if;
  if joined is not null and left_day is not null and left_day < joined then
    raise exception 'The leaving date is before the joining date';
  end if;
  if account is not null and exists (select 1 from public.pf_person p where p.profile_id = account and p.id is distinct from target) then
    raise exception 'That account is already connected to another person';
  end if;
  -- Unlinking your own record would let you decide your own leave, then link it again.
  if target is not null and not public.is_lab_admin()
     and exists (select 1 from public.pf_person p where p.id = target and p.profile_id = auth.uid())
     and account is distinct from auth.uid() then
    raise exception 'The account link of your own record must be changed by someone else';
  end if;
  if target is null then
    insert into public.pf_person (profile_id, full_name, person_type, supervisor_id, phone, joined_on, left_on, status)
    values (account, trim(new_name), new_type, supervisor, trim(coalesce(new_phone, '')), joined, left_day, coalesce(new_status, 'aktif'))
    returning id into saved;
  else
    update public.pf_person p
       set profile_id = account, full_name = trim(new_name), person_type = new_type, supervisor_id = supervisor, phone = trim(coalesce(new_phone, '')),
           joined_on = joined, left_on = left_day, status = coalesce(new_status, 'aktif')
     where p.id = target
    returning p.id into saved;
    if saved is null then
      raise exception 'Person not found';
    end if;
  end if;
  return saved;
end;
$$;

-- c. Contract changes (pay rates) now leave a row in the audit log too. Attendance
--    stays out of it on purpose: its rows hold coordinates (pf-hr.sql, section 11).
drop trigger if exists pf_audit on public.pf_contract;
create trigger pf_audit after insert or update or delete on public.pf_contract
  for each row execute function public.pf_audit();

-- d. Every clock-in and clock-out needs a selfie. A phone's location can be faked,
--    so being inside a work area no longer waives the photo. The name stays, so
--    pf_clock_in and pf_clock_out (pf-attendance-flex.sql) need no change.
create or replace function public.pf_check_photo_if_needed(me uuid, path text, within boolean)
returns void
language plpgsql immutable
as $$
begin
  if coalesce(path, '') = '' then
    raise exception 'A photo is required for every clock-in and clock-out'
      using hint = 'photo_required';
  end if;
  if split_part(path, '/', 1) <> me::text then
    raise exception 'The photo does not belong to this account';
  end if;
end;
$$;

revoke all on function public.pf_check_photo_if_needed(uuid, text, boolean) from public, anon, authenticated;

-- 4. Profiles (profiles.sql, edge-sync.sql) ---------------------------------------
-- People could delete their own profile row and create it again with another
-- lab_role, stepping out of 'mitra'. Now they may read, create and edit it, not
-- delete it, and a partner who was ever approved keeps that role unless an admin
-- changes it.
drop policy if exists "own profile" on public.profiles;
drop policy if exists "own profile read" on public.profiles;
drop policy if exists "own profile insert" on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile read" on public.profiles
  for select using (auth.uid() = id);
create policy "own profile insert" on public.profiles
  for insert with check (auth.uid() = id);
create policy "own profile update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.edge_partner_role_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_lab_admin()
     and old.lab_role = 'mitra' and (old.status = 'active' or old.approved_at is not null)
     and new.lab_role is distinct from old.lab_role then
    raise exception 'Ask a lab admin to change the role of a partner account.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists edge_partner_role_guard on public.profiles;
create trigger edge_partner_role_guard before update on public.profiles
  for each row execute function public.edge_partner_role_guard();

-- 5. Kanban links (kanban.sql) ------------------------------------------------------
-- A link attachment must be a web address, so a row written straight to the
-- database cannot hold a javascript: address. NOT VALID: existing rows are left
-- alone, every new or edited row is checked.
alter table public.kanban_card_attachments drop constraint if exists kanban_attachment_web_url;
alter table public.kanban_card_attachments
  add constraint kanban_attachment_web_url check (url is null or url ~* '^https?://') not valid;

-- 6. Partners are not lab members (accounts.sql, pf-model-storage.sql) ---------------
-- is_lab_member() only asked for an approved account, so an approved partner
-- (lab_role 'mitra') could read the guest book (visitor names, email, WhatsApp),
-- uploaded knowledge-base documents, Team Kanban boards, the member list and
-- instrument logs, and use the AI Assistant. Now a partner is never a lab member.
-- They keep agrosphere (agro_can, edge_readable_sites) and the Plant Factory
-- showcase model, which moves to is_approved_account(). An admin is always a
-- member. edge_partner_role_guard (section 4) stops a partner from changing
-- their own lab_role to get back in.
create or replace function public.is_lab_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and status = 'active'
       and (is_admin or coalesce(lab_role, '') <> 'mitra'));
$$;

create or replace function public.is_approved_account()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active');
$$;
revoke all on function public.is_approved_account() from public, anon;
grant execute on function public.is_approved_account() to authenticated;

drop policy if exists "pf_model_read_demo_viewers" on storage.objects;
create policy "pf_model_read_demo_viewers"
  on storage.objects for select to authenticated
  using (bucket_id = 'pf-model' and public.is_approved_account());

-- Check after running, signed in as a partner (expect false, 0, 0):
--   select public.is_lab_member();
--   select count(*) from public.guestbook_entries;
--   select count(*) from public.usage_logs;
