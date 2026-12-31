-- Newsroom (/newsroom): lab members write news here, an admin reviews it, and
-- POST /api/news/publish commits the approved article to the repository as a Field
-- Note (the same file the /admin CMS writes). This table holds drafts and the review;
-- the public site keeps reading src/content/notes.
-- Run manually in the Supabase SQL editor after accounts.sql and
-- security-hardening.sql. Safe to run again.
--
-- Who can do what (enforced here, not only in the pages):
--   - writers (a lab member an admin gave access to, table news_access): write, edit,
--       submit and delete their own news
--   - writers with can_publish: the same, and publish or take offline their own news
--       without a review
--   - lab admins: read and edit everyone's, ask for changes, publish, take offline, and
--       decide who has access
--   - other lab members, partners, pending accounts and visitors: nothing
-- The status and publishing columns are only changed by the functions in section 3:
-- the API role has no column privilege on them.

-- 1. Table ---------------------------------------------------------------------------
create table if not exists public.news_post (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid default auth.uid() references auth.users (id) on delete set null,
  -- draft: being written; review: waiting for an admin; changes: sent back with a
  -- note; published: the live article is this text.
  status        text not null default 'draft'
                check (status in ('draft', 'review', 'changes', 'published')),
  category      text not null default 'News' check (length(category) <= 60),
  date          date not null default ((now() at time zone 'Asia/Jakarta')::date),
  -- Indonesian and English text; at least one language is needed to submit.
  title_id      text not null default '' check (length(title_id) <= 200),
  excerpt_id    text not null default '' check (length(excerpt_id) <= 600),
  body_id       text not null default '' check (length(body_id) <= 60000),
  title_en      text not null default '' check (length(title_en) <= 200),
  excerpt_en    text not null default '' check (length(excerpt_en) <= 600),
  body_en       text not null default '' check (length(body_en) <= 60000),
  author_name   text not null default '' check (length(author_name) <= 120),
  dateline      text not null default '' check (length(dateline) <= 120),
  tags          text[] not null default '{}' check (coalesce(array_length(tags, 1), 0) <= 18),
  cover         text not null default '' check (length(cover) <= 500),
  -- File name of the Field Note without .json, fixed at the first publish.
  slug          text unique,
  -- True while the article is on the site.
  live          boolean not null default false,
  review_note   text not null default '',
  submitted_at  timestamptz,
  published_at  timestamptz,
  published_by  uuid references auth.users (id) on delete set null,
  commit_sha    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists news_post_author_idx on public.news_post (author_id, updated_at desc);
create index if not exists news_post_status_idx on public.news_post (status, updated_at desc);

create or replace function public.news_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
drop trigger if exists news_post_touch on public.news_post;
create trigger news_post_touch before update on public.news_post
  for each row execute function public.news_touch();

-- Who may write. No row: no access. Admins need none. Only the functions below read or
-- change it.
create table if not exists public.news_access (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  can_publish  boolean not null default false,
  granted_by   uuid references auth.users (id) on delete set null,
  updated_at   timestamptz not null default now()
);
alter table public.news_access enable row level security;
revoke all on public.news_access from public, anon, authenticated;

-- is_lab_member() as well, so access ends when an account is suspended or becomes a
-- partner.
create or replace function public.is_news_writer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_lab_admin()
      or (public.is_lab_member() and exists (select 1 from public.news_access where user_id = auth.uid()));
$$;

-- May this account publish this news: an admin any, a trusted writer their own.
create or replace function public.news_can_publish(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.news_post where id = target)
     and (public.is_lab_admin()
          or (public.is_lab_member()
              and exists (select 1 from public.news_access where user_id = auth.uid() and can_publish)
              and exists (select 1 from public.news_post where id = target and author_id = auth.uid())));
$$;

-- 2. Row Level Security ----------------------------------------------------------------
alter table public.news_post enable row level security;

drop policy if exists "news read" on public.news_post;
create policy "news read" on public.news_post for select to authenticated
  using (public.is_lab_admin() or (public.is_news_writer() and author_id = auth.uid()));

drop policy if exists "news create" on public.news_post;
create policy "news create" on public.news_post for insert to authenticated
  with check (public.is_news_writer() and author_id = auth.uid());

-- An author edits a draft, not text that is waiting for review or already live
-- (news_reopen first). An admin may also correct news under review.
drop policy if exists "news edit" on public.news_post;
create policy "news edit" on public.news_post for update to authenticated
  using ((public.is_lab_admin() and status <> 'published')
         or (public.is_news_writer() and author_id = auth.uid() and status in ('draft', 'changes')))
  with check (public.is_lab_admin() or (public.is_news_writer() and author_id = auth.uid()));

-- News that is on the site, or was, keeps its row: its file is in the repository.
drop policy if exists "news delete" on public.news_post;
create policy "news delete" on public.news_post for delete to authenticated
  using (slug is null
         and (public.is_lab_admin()
              or (public.is_news_writer() and author_id = auth.uid() and status in ('draft', 'changes'))));

revoke all on public.news_post from public, anon, authenticated;
grant select, delete on public.news_post to authenticated;
grant insert (category, date, title_id, excerpt_id, body_id, title_en, excerpt_en, body_en,
              author_name, dateline, tags, cover) on public.news_post to authenticated;
grant update (category, date, title_id, excerpt_id, body_id, title_en, excerpt_en, body_en,
              author_name, dateline, tags, cover) on public.news_post to authenticated;

-- 3. Workflow --------------------------------------------------------------------------
-- What the pages need to know about the signed-in account.
drop function if exists public.news_me();
create function public.news_me()
returns table (admin boolean, writer boolean, publisher boolean)
language sql
stable
security definer
set search_path = public
as $$
  select public.is_lab_admin(), public.is_news_writer(),
         public.is_lab_admin() or (public.is_news_writer()
           and exists (select 1 from public.news_access where user_id = auth.uid() and can_publish));
$$;

-- Author: hand in for review, take back, or start editing a published article again
-- (the live version stays up until the new text is published).
create or replace function public.news_submit(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.news_post
     set status = 'review', submitted_at = now(), review_note = ''
   where id = target and status in ('draft', 'changes')
     and public.is_news_writer() and (author_id = auth.uid() or public.is_lab_admin())
     and ((length(trim(title_id)) > 0 and length(trim(body_id)) > 0)
          or (length(trim(title_en)) > 0 and length(trim(body_en)) > 0));
  if not found then
    raise exception 'This news cannot be submitted: it needs a title and text, and must be your own draft';
  end if;
end;
$$;

create or replace function public.news_reopen(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.news_post
     set status = 'draft'
   where id = target and status in ('review', 'published')
     and public.is_news_writer() and (author_id = auth.uid() or public.is_lab_admin());
  if not found then
    raise exception 'This news cannot be opened for editing';
  end if;
end;
$$;

-- Admin: send back with a note for the author.
create or replace function public.news_request_changes(target uuid, note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_lab_admin() then
    raise exception 'Only a lab admin can review news';
  end if;
  if length(trim(coalesce(note, ''))) = 0 then
    raise exception 'Write what needs to change';
  end if;
  update public.news_post
     set status = 'changes', review_note = left(trim(note), 2000)
   where id = target and status = 'review';
  if not found then
    raise exception 'This news is not waiting for review';
  end if;
end;
$$;

-- Called by /api/news/publish with the publisher's own session. The file name is reserved
-- before the commit, so a retry after a failure writes the same file.
create or replace function public.news_reserve_slug(target uuid, new_slug text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  saved text;
begin
  if not public.news_can_publish(target) then
    raise exception 'This account cannot publish this news';
  end if;
  if new_slug !~ '^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*$' or length(new_slug) > 110 then
    raise exception 'Invalid file name';
  end if;
  update public.news_post set slug = coalesce(slug, new_slug) where id = target returning slug into saved;
  if saved is null then
    raise exception 'No such news';
  end if;
  return saved;
end;
$$;

-- is_live false takes the article offline (the file stays, marked hidden).
create or replace function public.news_mark_published(target uuid, sha text, is_live boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.news_can_publish(target) then
    raise exception 'This account cannot publish this news';
  end if;
  update public.news_post
     set status = case when is_live then 'published' else 'draft' end,
         live = is_live,
         review_note = case when is_live then '' else review_note end,
         published_at = case when is_live then now() else published_at end,
         published_by = case when is_live then auth.uid() else published_by end,
         commit_sha = sha
   where id = target and slug is not null;
  if not found then
    raise exception 'No such news';
  end if;
end;
$$;

-- Names for the list: an admin sees who wrote what (profiles are private otherwise).
create or replace function public.news_authors()
returns table (id uuid, full_name text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, coalesce(nullif(trim(p.full_name), ''), p.preferred_name)
    from public.profiles p
   where public.is_lab_admin() and exists (select 1 from public.news_post n where n.author_id = p.id);
$$;

-- Access page: every account that can be given access, and what it has now.
create or replace function public.news_access_list()
returns table (user_id uuid, full_name text, email text, lab_role text, admin boolean, level text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_lab_admin() then
    raise exception 'Only a lab admin can manage newsroom access';
  end if;
  return query
    select p.id, coalesce(nullif(trim(p.full_name), ''), nullif(trim(p.preferred_name), ''), ''),
           u.email::text, coalesce(p.lab_role, ''), coalesce(p.is_admin, false),
           case when p.is_admin or a.can_publish then 'publish' when a.user_id is not null then 'write' else 'none' end
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.news_access a on a.user_id = p.id
     where p.status = 'active' and (p.is_admin or coalesce(p.lab_role, '') <> 'mitra')
     order by 2, 3;
end;
$$;

-- level: 'none', 'write' (an admin publishes) or 'publish' (without a review).
create or replace function public.news_set_access(member uuid, new_level text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_lab_admin() then
    raise exception 'Only a lab admin can manage newsroom access';
  end if;
  if new_level = 'none' then
    delete from public.news_access where user_id = member;
  elsif new_level in ('write', 'publish') then
    if not exists (select 1 from public.profiles
                    where id = member and status = 'active' and coalesce(lab_role, '') <> 'mitra') then
      raise exception 'Only an approved lab member can get newsroom access';
    end if;
    insert into public.news_access (user_id, can_publish, granted_by)
    values (member, new_level = 'publish', auth.uid())
    on conflict (user_id) do update
      set can_publish = excluded.can_publish, granted_by = excluded.granted_by, updated_at = now();
  else
    raise exception 'Unknown access level';
  end if;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['is_news_writer()', 'news_can_publish(uuid)', 'news_access_list()',
                           'news_set_access(uuid, text)', 'news_me()', 'news_submit(uuid)', 'news_reopen(uuid)',
                           'news_request_changes(uuid, text)', 'news_reserve_slug(uuid, text)',
                           'news_mark_published(uuid, text, boolean)', 'news_authors()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

-- 4. Photos ------------------------------------------------------------------------------
-- Photos of a draft, at '{user_id}/{news_id}/{uuid}.webp'. Public to read, because they
-- are meant for the site and the address cannot be guessed; publishing copies them into
-- the repository. The page converts every photo to WebP before it is sent (JPEG where
-- the browser cannot write WebP).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('news', 'news', true, 5242880, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "news photos add" on storage.objects;
create policy "news photos add" on storage.objects for insert to authenticated
  with check (bucket_id = 'news' and public.is_news_writer() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "news photos list" on storage.objects;
create policy "news photos list" on storage.objects for select to authenticated
  using (bucket_id = 'news' and ((public.is_news_writer() and (storage.foldername(name))[1] = auth.uid()::text) or public.is_lab_admin()));
drop policy if exists "news photos remove" on storage.objects;
create policy "news photos remove" on storage.objects for delete to authenticated
  using (bucket_id = 'news' and ((public.is_news_writer() and (storage.foldername(name))[1] = auth.uid()::text) or public.is_lab_admin()));
