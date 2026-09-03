create table if not exists public.image_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  original_name text not null check (char_length(original_name) between 1 and 200),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  byte_size integer not null check (byte_size > 0 and byte_size <= 10485760),
  storage_path text not null unique,
  status text not null default 'pending' check (status in ('pending', 'ready')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists image_transfers_user_created_idx
  on public.image_transfers (user_id, created_at desc, id desc);
create index if not exists image_transfers_expiry_idx
  on public.image_transfers (expires_at)
  where status = 'ready';

drop trigger if exists image_transfers_set_updated_at on public.image_transfers;
create trigger image_transfers_set_updated_at before update on public.image_transfers
for each row execute function public.set_portal_updated_at();

alter table public.image_transfers enable row level security;
revoke all on table public.image_transfers from anon, authenticated;
grant select, insert, update, delete on table public.image_transfers to authenticated;

create policy "portal user selects image transfers" on public.image_transfers for select to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user inserts image transfers" on public.image_transfers for insert to authenticated
with check (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user updates image transfers" on public.image_transfers for update to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id)
with check (public.portal_is_allowed_user() and (select auth.uid()) = user_id);
create policy "portal user deletes image transfers" on public.image_transfers for delete to authenticated
using (public.portal_is_allowed_user() and (select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('image-transfers', 'image-transfers', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "portal user selects transfer files" on storage.objects;
create policy "portal user selects transfer files" on storage.objects for select to authenticated
using (
  bucket_id = 'image-transfers'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "portal user inserts transfer files" on storage.objects;
create policy "portal user inserts transfer files" on storage.objects for insert to authenticated
with check (
  bucket_id = 'image-transfers'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "portal user updates transfer files" on storage.objects;
create policy "portal user updates transfer files" on storage.objects for update to authenticated
using (
  bucket_id = 'image-transfers'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'image-transfers'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "portal user deletes transfer files" on storage.objects;
create policy "portal user deletes transfer files" on storage.objects for delete to authenticated
using (
  bucket_id = 'image-transfers'
  and public.portal_is_allowed_user()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
