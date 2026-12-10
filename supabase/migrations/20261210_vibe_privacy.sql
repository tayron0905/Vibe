-- Vibe: profiles, video privacy and private video storage
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  is_private boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  caption text not null default '',
  visibility text not null default 'public' check (visibility in ('public','private')),
  created_at timestamptz not null default now()
);

create index if not exists videos_created_at_idx on public.videos(created_at desc);
create index if not exists videos_user_id_idx on public.videos(user_id);

create or replace function public.handle_new_vibe_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $vibe$
declare
  chosen_username text;
begin
  chosen_username := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    'user_' || substr(new.id::text, 1, 8)
  );

  insert into public.profiles (id, username, is_private)
  values (
    new.id,
    chosen_username,
    coalesce((new.raw_user_meta_data ->> 'is_private')::boolean, false)
  )
  on conflict do nothing;

  if not exists (select 1 from public.profiles p where p.id = new.id) then
    insert into public.profiles (id, username, is_private)
    values (
      new.id,
      'user_' || substr(new.id::text, 1, 12),
      coalesce((new.raw_user_meta_data ->> 'is_private')::boolean, false)
    )
    on conflict do nothing;
  end if;
  return new;
end;
$vibe$;

drop trigger if exists on_vibe_user_created on auth.users;
create trigger on_vibe_user_created
after insert on auth.users
for each row execute procedure public.handle_new_vibe_user();

insert into public.profiles (id, username)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'username'), ''),
    'user_' || substr(u.id::text, 1, 8)
  )
from auth.users u
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.videos enable row level security;

drop policy if exists "Profiles visible by privacy" on public.profiles;
create policy "Profiles visible by privacy" on public.profiles
for select to authenticated
using (
  id = auth.uid()
  or is_private = false
  or exists (
    select 1 from public.follows f
    where f.follower_id = auth.uid()
      and f.following_id = profiles.id
      and f.status = 'accepted'
  )
);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "Users create own follow requests" on public.follows;
create policy "Users create own follow requests" on public.follows
for insert to authenticated
with check (follower_id = auth.uid() and status = 'pending');

drop policy if exists "Users read own follow relationships" on public.follows;
create policy "Users read own follow relationships" on public.follows
for select to authenticated
using (follower_id = auth.uid() or following_id = auth.uid());

drop policy if exists "Profile owners accept follow requests" on public.follows;
create policy "Profile owners accept follow requests" on public.follows
for update to authenticated
using (following_id = auth.uid())
with check (following_id = auth.uid() and status = 'accepted');
revoke update on public.follows from authenticated;
grant update (status) on public.follows to authenticated;

drop policy if exists "Users cancel own follow requests" on public.follows;
create policy "Users cancel own follow requests" on public.follows
for delete to authenticated
using (follower_id = auth.uid());

drop policy if exists "Videos visible according to privacy" on public.videos;
create policy "Videos visible according to privacy" on public.videos
for select to authenticated
using (
  user_id = auth.uid()
  or (
    visibility = 'public'
    and exists (
      select 1 from public.profiles p
      where p.id = videos.user_id
        and (
          p.is_private = false
          or exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid()
              and f.following_id = videos.user_id
              and f.status = 'accepted'
          )
        )
    )
  )
);

drop policy if exists "Users insert own videos" on public.videos;
create policy "Users insert own videos" on public.videos
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Users update own videos" on public.videos;
create policy "Users update own videos" on public.videos
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Users delete own videos" on public.videos;
create policy "Users delete own videos" on public.videos
for delete to authenticated
using (user_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 104857600, array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public = false, file_size_limit = 104857600,
  allowed_mime_types = array['video/mp4','video/webm','video/quicktime'];

drop policy if exists "Users upload videos to own folder" on storage.objects;
create policy "Users upload videos to own folder" on storage.objects
for insert to authenticated
with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Read only permitted videos" on storage.objects;
create policy "Read only permitted videos" on storage.objects
for select to authenticated
using (
  bucket_id = 'videos'
  and exists (
    select 1 from public.videos v
    where v.storage_path = storage.objects.name
  )
);

drop policy if exists "Users delete own video files" on storage.objects;
create policy "Users delete own video files" on storage.objects
for delete to authenticated
using (
  bucket_id = 'videos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
