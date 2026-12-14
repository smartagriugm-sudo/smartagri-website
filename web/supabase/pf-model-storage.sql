-- Private bucket for the ERP's 3D model. Run manually in the Supabase SQL editor,
-- after pf-foundation.sql (it uses public.pf_is_member()). Then upload the files as
-- described in docs/setup/SETUP-ERP-MODEL.md.
--
-- Only signed-in accounts can read, through short-lived signed links: lab members
-- for the Plant Factory, and every approved account for the demo (below). There is
-- deliberately no write policy: files are uploaded from the Supabase dashboard.

insert into storage.buckets (id, name, public)
values ('pf-model', 'pf-model', false)
on conflict (id) do update set public = false;

drop policy if exists "pf_model_read_lab_members" on storage.objects;
create policy "pf_model_read_lab_members"
  on storage.objects for select to authenticated
  using (bucket_id = 'pf-model' and public.pf_is_member());

-- The Plant Factory showcase (/plant-factory-showcase, sample records in the app itself)
-- opens to every approved account, partners included, and shows the same model. So
-- any active account may read the model too. The model shows the building and its
-- equipment, no records. Safe to run this file again.
drop policy if exists "pf_model_read_demo_viewers" on storage.objects;
create policy "pf_model_read_demo_viewers"
  on storage.objects for select to authenticated
  using (bucket_id = 'pf-model' and public.is_approved_account());
