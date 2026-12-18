-- ============================================================================
-- Skema Database Multi-Perangkat (Supabase PostgreSQL + Row-Level Security)
-- Aplikasi: Sistem Management Dinas Pendidikan Kecamatan Selaawi
-- Petunjuk: Salin seluruh isi file ini ke Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

create table if not exists public.app_user_backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  snapshot jsonb not null,
  record_count integer not null default 0,
  device_label text not null default '',
  sync_token text not null default '',
  client_updated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.app_user_backups
  add column if not exists record_count integer not null default 0;

alter table public.app_user_backups
  add column if not exists device_label text not null default '';

alter table public.app_user_backups
  add column if not exists sync_token text not null default '';

alter table public.app_user_backups
  add column if not exists client_updated_at timestamptz not null default now();

alter table public.app_user_backups
  add column if not exists updated_at timestamptz not null default now();

-- Berikan izin akses schema & tabel ke role authenticated
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.app_user_backups to authenticated;

-- Aktifkan Row-Level Security (RLS)
alter table public.app_user_backups enable row level security;

-- Kebijakan akses ketat: setiap pengguna hanya dapat membaca/mengubah datanya sendiri
drop policy if exists "app_user_backups_select_own" on public.app_user_backups;
create policy "app_user_backups_select_own"
  on public.app_user_backups
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "app_user_backups_insert_own" on public.app_user_backups;
create policy "app_user_backups_insert_own"
  on public.app_user_backups
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "app_user_backups_update_own" on public.app_user_backups;
create policy "app_user_backups_update_own"
  on public.app_user_backups
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "app_user_backups_delete_own" on public.app_user_backups;
create policy "app_user_backups_delete_own"
  on public.app_user_backups
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Trigger pembaruan otomatis kolom updated_at
create or replace function public.set_app_user_backups_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_app_user_backups_updated_at on public.app_user_backups;
create trigger trg_app_user_backups_updated_at
  before update on public.app_user_backups
  for each row
  execute function public.set_app_user_backups_updated_at();

-- Aktifkan Supabase Realtime agar perubahan antar perangkat tersinkron otomatis
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'app_user_backups'
    ) then
      alter publication supabase_realtime add table public.app_user_backups;
    end if;
  end if;
exception
  when others then
    null;
end $$;
