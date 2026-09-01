create extension if not exists pgcrypto;

create or replace function public.portal_is_allowed_user()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'amoter1119@gmail.com';
$$;

revoke all on function public.portal_is_allowed_user() from public;
grant execute on function public.portal_is_allowed_user() to authenticated;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint posts_body_length check (char_length(coalesce(body, '')) <= 1000),
  constraint posts_publish_state check (
    (status = 'draft' and published_at is null)
    or (status = 'published' and published_at is not null)
  )
);

create table if not exists public.post_images (
  id uuid primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  width integer not null check (width > 0 and width <= 1920),
  height integer not null check (height > 0 and height <= 1920),
  byte_size integer not null check (byte_size > 0 and byte_size <= 4194304),
  sort_order smallint not null check (sort_order between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (post_id, sort_order)
);

create table if not exists public.post_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint replies_body_length check (char_length(coalesce(body, '')) <= 500),
  constraint replies_publish_state check (
    (status = 'draft' and published_at is null)
    or (status = 'published' and published_at is not null)
  )
);

create table if not exists public.reply_images (
  id uuid primary key,
  reply_id uuid not null unique references public.post_replies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  width integer not null check (width > 0 and width <= 1920),
  height integer not null check (height > 0 and height <= 1920),
  byte_size integer not null check (byte_size > 0 and byte_size <= 4194304),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posts_timeline_idx
  on public.posts (user_id, published_at desc, id desc)
  where status = 'published' and deleted_at is null;
create index if not exists posts_trash_idx
  on public.posts (user_id, deleted_at desc)
  where deleted_at is not null;
create index if not exists replies_post_timeline_idx
  on public.post_replies (post_id, published_at asc, id asc)
  where status = 'published' and deleted_at is null;
create index if not exists replies_trash_idx
  on public.post_replies (user_id, deleted_at desc)
  where deleted_at is not null;

create or replace function public.set_portal_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at before update on public.posts
for each row execute function public.set_portal_updated_at();
drop trigger if exists post_images_set_updated_at on public.post_images;
create trigger post_images_set_updated_at before update on public.post_images
for each row execute function public.set_portal_updated_at();
drop trigger if exists replies_set_updated_at on public.post_replies;
create trigger replies_set_updated_at before update on public.post_replies
for each row execute function public.set_portal_updated_at();
drop trigger if exists reply_images_set_updated_at on public.reply_images;
create trigger reply_images_set_updated_at before update on public.reply_images
for each row execute function public.set_portal_updated_at();

alter table public.posts enable row level security;
alter table public.post_images enable row level security;
alter table public.post_replies enable row level security;
alter table public.reply_images enable row level security;

revoke all on table public.posts, public.post_images, public.post_replies, public.reply_images from anon, authenticated;
grant select, insert, update, delete on table public.posts, public.post_images, public.post_replies, public.reply_images to authenticated;

create policy "portal user selects posts" on public.posts for select to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user inserts posts" on public.posts for insert to authenticated
with check (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user updates posts" on public.posts for update to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id)
with check (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user deletes posts" on public.posts for delete to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);

create policy "portal user selects post images" on public.post_images for select to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user inserts post images" on public.post_images for insert to authenticated
with check (
  public.portal_is_allowed_user()
  and (select auth.uid()) = user_id
  and exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
);
create policy "portal user updates post images" on public.post_images for update to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id)
with check (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user deletes post images" on public.post_images for delete to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);

create policy "portal user selects replies" on public.post_replies for select to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user inserts replies" on public.post_replies for insert to authenticated
with check (
  public.portal_is_allowed_user()
  and (select auth.uid()) = user_id
  and exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
);
create policy "portal user updates replies" on public.post_replies for update to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id)
with check (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user deletes replies" on public.post_replies for delete to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);

create policy "portal user selects reply images" on public.reply_images for select to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user inserts reply images" on public.reply_images for insert to authenticated
with check (
  public.portal_is_allowed_user()
  and (select auth.uid()) = user_id
  and exists (select 1 from public.post_replies r where r.id = reply_id and r.user_id = (select auth.uid()))
);
create policy "portal user updates reply images" on public.reply_images for update to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id)
with check (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user deletes reply images" on public.reply_images for delete to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', false, 4194304, array['image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "portal user selects post files" on storage.objects;
create policy "portal user selects post files" on storage.objects for select to authenticated
using (
  bucket_id = 'post-images'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "portal user inserts post files" on storage.objects;
create policy "portal user inserts post files" on storage.objects for insert to authenticated
with check (
  bucket_id = 'post-images'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "portal user updates post files" on storage.objects;
create policy "portal user updates post files" on storage.objects for update to authenticated
using (
  bucket_id = 'post-images'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'post-images'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "portal user deletes post files" on storage.objects;
create policy "portal user deletes post files" on storage.objects for delete to authenticated
using (
  bucket_id = 'post-images'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
