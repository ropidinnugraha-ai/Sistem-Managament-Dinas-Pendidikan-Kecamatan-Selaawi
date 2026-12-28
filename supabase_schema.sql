-- ============================================================================
-- Skema Database Multi-Perangkat & Sistem 29 Sekolah + Persetujuan Admin
-- Aplikasi: Sistem Management Dinas Pendidikan Kecamatan Selaawi
-- Petunjuk: Salin seluruh isi file ini ke Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Cadangan Penuh Pribadi Admin (Multi-Perangkat untuk Keuangan, Surat, Daftar 1, dll.)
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

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.app_user_backups to authenticated;

alter table public.app_user_backups enable row level security;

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

create or replace function public.set_generic_updated_at()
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
  execute function public.set_generic_updated_at();

-- ============================================================================
-- 2. Daftar Akses Akun Cloud (Admin Utama + 29 Operator Sekolah)
-- ============================================================================
create table if not exists public.cloud_school_accounts (
  email text primary key,
  user_id uuid unique references auth.users (id) on delete set null,
  role text not null default 'operator' check (role in ('admin', 'operator')),
  school_key text not null default '',
  assigned_school text not null default '',
  npsn text not null default '',
  is_active boolean not null default true,
  password_initialized_at timestamptz,
  password_updated_at timestamptz,
  password_reset_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cloud_school_accounts_email_lowercase check (email = lower(trim(email)))
);

alter table public.cloud_school_accounts
  add column if not exists password_initialized_at timestamptz;
alter table public.cloud_school_accounts
  add column if not exists password_updated_at timestamptz;
alter table public.cloud_school_accounts
  add column if not exists password_reset_requested_at timestamptz;

create index if not exists idx_cloud_school_accounts_user_id
  on public.cloud_school_accounts (user_id);

create index if not exists idx_cloud_school_accounts_school_key
  on public.cloud_school_accounts (school_key);

-- Daftarkan email Admin Utama agar langsung memiliki akses penuh Admin
insert into public.cloud_school_accounts (
  email,
  role,
  school_key,
  assigned_school,
  npsn,
  is_active
)
values (
  'ropidinnugraha@gmail.com',
  'admin',
  '',
  'Admin Utama Kecamatan',
  '',
  true
)
on conflict (email) do update
set
  role = 'admin',
  is_active = true,
  updated_at = now();

drop trigger if exists trg_cloud_school_accounts_updated_at on public.cloud_school_accounts;
create trigger trg_cloud_school_accounts_updated_at
  before update on public.cloud_school_accounts
  for each row
  execute function public.set_generic_updated_at();

-- Fungsi bantu otorisasi sisi server (dipakai oleh RLS agar sekolah lain tidak bisa bocor)
create or replace function public.is_cloud_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.cloud_school_accounts a
    where a.is_active = true
      and a.role = 'admin'
      and (
        a.user_id = auth.uid()
        or (
          a.user_id is null
          and a.email = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
        )
      )
  );
$$;

create or replace function public.current_user_school_key()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select a.school_key
      from public.cloud_school_accounts a
      where a.is_active = true
        and a.role = 'operator'
        and a.school_key <> ''
        and (
          a.user_id = auth.uid()
          or (
            a.user_id is null
            and a.email = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
          )
        )
      limit 1
    ),
    ''
  );
$$;

create or replace function public.current_user_school_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select a.assigned_school
      from public.cloud_school_accounts a
      where a.is_active = true
        and a.role = 'operator'
        and a.school_key <> ''
        and (
          a.user_id = auth.uid()
          or (
            a.user_id is null
            and a.email = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
          )
        )
      limit 1
    ),
    ''
  );
$$;

create or replace function public.is_active_school_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_school_key() <> '';
$$;

-- RPC aman untuk klaim akun sekolah/admin saat login via Supabase Auth
create or replace function public.claim_cloud_school_account()
returns table (
  email text,
  role text,
  assigned_school text,
  school_key text,
  npsn text,
  is_active boolean
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_row public.cloud_school_accounts%rowtype;
begin
  if v_uid is null or v_email = '' then
    raise exception 'Sesi login Cloud belum aktif.';
  end if;

  -- Jika belum ada satu pun Admin di database, jadikan pengguna pertama sebagai Admin
  if not exists (select 1 from public.cloud_school_accounts csa where csa.role = 'admin') then
    insert into public.cloud_school_accounts (
      email,
      user_id,
      role,
      school_key,
      assigned_school,
      npsn,
      is_active
    )
    values (
      v_email,
      v_uid,
      'admin',
      '',
      'Admin Utama Kecamatan',
      '',
      true
    )
    on conflict (email) do update
    set
      user_id = v_uid,
      role = 'admin',
      is_active = true,
      updated_at = now();
  end if;

  select *
  into v_row
  from public.cloud_school_accounts csa
  where csa.user_id = v_uid
     or csa.email = v_email
  order by case when csa.user_id = v_uid then 0 else 1 end
  limit 1;

  if not found then
    return query
    select
      v_email,
      'unassigned'::text,
      ''::text,
      ''::text,
      ''::text,
      false;
    return;
  end if;

  if v_row.user_id is null or v_row.password_initialized_at is null then
    update public.cloud_school_accounts csa
    set user_id = coalesce(csa.user_id, v_uid),
        password_initialized_at = coalesce(csa.password_initialized_at, now()),
        password_updated_at = coalesce(csa.password_updated_at, now()),
        updated_at = now()
    where csa.email = v_row.email
      and (csa.user_id is null or csa.user_id = v_uid);
  end if;

  return query
  select
    v_row.email,
    case when v_row.is_active then v_row.role else 'unassigned'::text end,
    v_row.assigned_school,
    v_row.school_key,
    v_row.npsn,
    v_row.is_active;
end;
$$;

create or replace function public.mark_cloud_password_updated()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
begin
  if v_uid is null or v_email = '' then
    return;
  end if;

  update public.cloud_school_accounts csa
  set password_initialized_at = coalesce(csa.password_initialized_at, now()),
      password_updated_at = now(),
      password_reset_requested_at = null,
      updated_at = now()
  where csa.user_id = v_uid
     or csa.email = v_email;
end;
$$;

grant select, insert, update, delete on table public.cloud_school_accounts to authenticated;
alter table public.cloud_school_accounts enable row level security;

drop policy if exists "cloud_school_accounts_select" on public.cloud_school_accounts;
create policy "cloud_school_accounts_select"
  on public.cloud_school_accounts
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or user_id = auth.uid()
    or email = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );

drop policy if exists "cloud_school_accounts_insert_admin" on public.cloud_school_accounts;
create policy "cloud_school_accounts_insert_admin"
  on public.cloud_school_accounts
  for insert
  to authenticated
  with check (public.is_cloud_admin());

drop policy if exists "cloud_school_accounts_update_admin" on public.cloud_school_accounts;
create policy "cloud_school_accounts_update_admin"
  on public.cloud_school_accounts
  for update
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

drop policy if exists "cloud_school_accounts_delete_admin" on public.cloud_school_accounts;
create policy "cloud_school_accounts_delete_admin"
  on public.cloud_school_accounts
  for delete
  to authenticated
  using (public.is_cloud_admin());

-- ============================================================================
-- 3. Data Resmi Terverifikasi per Sekolah (Hanya Admin yang boleh tulis langsung)
-- ============================================================================
create table if not exists public.cloud_profil_sekolah (
  id text primary key,
  school_key text not null,
  nama_sekolah text not null,
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_profil_sekolah_school_key
  on public.cloud_profil_sekolah (school_key);

create table if not exists public.cloud_profil_guru (
  id text primary key,
  school_key text not null,
  asal_sekolah text not null default '',
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_profil_guru_school_key
  on public.cloud_profil_guru (school_key);

create table if not exists public.cloud_profil_tendik (
  id text primary key,
  school_key text not null,
  asal_sekolah text not null default '',
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_profil_tendik_school_key
  on public.cloud_profil_tendik (school_key);

drop trigger if exists trg_cloud_profil_sekolah_updated_at on public.cloud_profil_sekolah;
create trigger trg_cloud_profil_sekolah_updated_at
  before update on public.cloud_profil_sekolah
  for each row
  execute function public.set_generic_updated_at();

drop trigger if exists trg_cloud_profil_guru_updated_at on public.cloud_profil_guru;
create trigger trg_cloud_profil_guru_updated_at
  before update on public.cloud_profil_guru
  for each row
  execute function public.set_generic_updated_at();

drop trigger if exists trg_cloud_profil_tendik_updated_at on public.cloud_profil_tendik;
create trigger trg_cloud_profil_tendik_updated_at
  before update on public.cloud_profil_tendik
  for each row
  execute function public.set_generic_updated_at();

grant select, insert, update, delete on table public.cloud_profil_sekolah to authenticated;
grant select, insert, update, delete on table public.cloud_profil_guru to authenticated;
grant select, insert, update, delete on table public.cloud_profil_tendik to authenticated;

alter table public.cloud_profil_sekolah enable row level security;
alter table public.cloud_profil_guru enable row level security;
alter table public.cloud_profil_tendik enable row level security;

-- RLS Ketat: Sekolah hanya bisa membaca miliknya sendiri; menulis langsung hanya Admin
drop policy if exists "cloud_profil_sekolah_select" on public.cloud_profil_sekolah;
create policy "cloud_profil_sekolah_select"
  on public.cloud_profil_sekolah
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (public.is_active_school_operator() and school_key = public.current_user_school_key())
  );

drop policy if exists "cloud_profil_sekolah_write_admin" on public.cloud_profil_sekolah;
create policy "cloud_profil_sekolah_write_admin"
  on public.cloud_profil_sekolah
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

drop policy if exists "cloud_profil_guru_select" on public.cloud_profil_guru;
create policy "cloud_profil_guru_select"
  on public.cloud_profil_guru
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (public.is_active_school_operator() and school_key = public.current_user_school_key())
  );

drop policy if exists "cloud_profil_guru_write_admin" on public.cloud_profil_guru;
create policy "cloud_profil_guru_write_admin"
  on public.cloud_profil_guru
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

drop policy if exists "cloud_profil_tendik_select" on public.cloud_profil_tendik;
create policy "cloud_profil_tendik_select"
  on public.cloud_profil_tendik
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (public.is_active_school_operator() and school_key = public.current_user_school_key())
  );

drop policy if exists "cloud_profil_tendik_write_admin" on public.cloud_profil_tendik;
create policy "cloud_profil_tendik_write_admin"
  on public.cloud_profil_tendik
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

-- ============================================================================
-- 3B. Data Daftar 1 Terverifikasi per Sekolah (Siswa, Guru, Tendik)
-- ============================================================================
create table if not exists public.cloud_daftar1_siswa (
  id text primary key,
  school_key text not null,
  nama_sekolah text not null,
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_daftar1_siswa_school_key
  on public.cloud_daftar1_siswa (school_key);

create table if not exists public.cloud_daftar1_guru (
  id text primary key,
  school_key text not null,
  nama_sekolah text not null,
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_daftar1_guru_school_key
  on public.cloud_daftar1_guru (school_key);

create table if not exists public.cloud_daftar1_tendik (
  id text primary key,
  school_key text not null,
  nama_sekolah text not null,
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_daftar1_tendik_school_key
  on public.cloud_daftar1_tendik (school_key);

drop trigger if exists trg_cloud_daftar1_siswa_updated_at on public.cloud_daftar1_siswa;
create trigger trg_cloud_daftar1_siswa_updated_at
  before update on public.cloud_daftar1_siswa
  for each row
  execute function public.set_generic_updated_at();

drop trigger if exists trg_cloud_daftar1_guru_updated_at on public.cloud_daftar1_guru;
create trigger trg_cloud_daftar1_guru_updated_at
  before update on public.cloud_daftar1_guru
  for each row
  execute function public.set_generic_updated_at();

drop trigger if exists trg_cloud_daftar1_tendik_updated_at on public.cloud_daftar1_tendik;
create trigger trg_cloud_daftar1_tendik_updated_at
  before update on public.cloud_daftar1_tendik
  for each row
  execute function public.set_generic_updated_at();

grant select, insert, update, delete on table public.cloud_daftar1_siswa to authenticated;
grant select, insert, update, delete on table public.cloud_daftar1_guru to authenticated;
grant select, insert, update, delete on table public.cloud_daftar1_tendik to authenticated;

alter table public.cloud_daftar1_siswa enable row level security;
alter table public.cloud_daftar1_guru enable row level security;
alter table public.cloud_daftar1_tendik enable row level security;

drop policy if exists "cloud_daftar1_siswa_select" on public.cloud_daftar1_siswa;
create policy "cloud_daftar1_siswa_select"
  on public.cloud_daftar1_siswa
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (public.is_active_school_operator() and school_key = public.current_user_school_key())
  );

drop policy if exists "cloud_daftar1_siswa_write_admin" on public.cloud_daftar1_siswa;
create policy "cloud_daftar1_siswa_write_admin"
  on public.cloud_daftar1_siswa
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

drop policy if exists "cloud_daftar1_guru_select" on public.cloud_daftar1_guru;
create policy "cloud_daftar1_guru_select"
  on public.cloud_daftar1_guru
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (public.is_active_school_operator() and school_key = public.current_user_school_key())
  );

drop policy if exists "cloud_daftar1_guru_write_admin" on public.cloud_daftar1_guru;
create policy "cloud_daftar1_guru_write_admin"
  on public.cloud_daftar1_guru
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

drop policy if exists "cloud_daftar1_tendik_select" on public.cloud_daftar1_tendik;
create policy "cloud_daftar1_tendik_select"
  on public.cloud_daftar1_tendik
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (public.is_active_school_operator() and school_key = public.current_user_school_key())
  );

drop policy if exists "cloud_daftar1_tendik_write_admin" on public.cloud_daftar1_tendik;
create policy "cloud_daftar1_tendik_write_admin"
  on public.cloud_daftar1_tendik
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

-- ============================================================================
-- 4. Antrian Pengajuan Perubahan Data (Tambah / Edit / Hapus -> Persetujuan Admin)
-- ============================================================================
create table if not exists public.school_change_requests (
  id uuid primary key default gen_random_uuid(),
  school_key text not null,
  school_name text not null,
  entity_type text not null check (
    entity_type in (
      'profil_sekolah',
      'profil_guru',
      'profil_tendik',
      'daftar1_siswa',
      'daftar1_guru',
      'daftar1_tendik'
    )
  ),
  action text not null check (action in ('create', 'update', 'delete')),
  record_id text not null,
  target_label text not null default '',
  before_data jsonb,
  after_data jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_by_user_id uuid references auth.users (id) on delete set null,
  requested_by_email text not null default '',
  reviewed_by_user_id uuid references auth.users (id) on delete set null,
  reviewed_by_email text not null default '',
  review_note text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.school_change_requests
  drop constraint if exists school_change_requests_entity_type_check;
alter table public.school_change_requests
  add constraint school_change_requests_entity_type_check check (
    entity_type in (
      'profil_sekolah',
      'profil_guru',
      'profil_tendik',
      'daftar1_siswa',
      'daftar1_guru',
      'daftar1_tendik'
    )
  );

create index if not exists idx_school_change_requests_status_created
  on public.school_change_requests (status, created_at desc);

create index if not exists idx_school_change_requests_school_created
  on public.school_change_requests (school_key, created_at desc);

grant select, insert, update, delete on table public.school_change_requests to authenticated;
alter table public.school_change_requests enable row level security;

drop policy if exists "school_change_requests_select" on public.school_change_requests;
create policy "school_change_requests_select"
  on public.school_change_requests
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (public.is_active_school_operator() and school_key = public.current_user_school_key())
  );

drop policy if exists "school_change_requests_insert" on public.school_change_requests;
create policy "school_change_requests_insert"
  on public.school_change_requests
  for insert
  to authenticated
  with check (
    public.is_cloud_admin()
    or (
      public.is_active_school_operator()
      and school_key = public.current_user_school_key()
      and school_name = public.current_user_school_name()
      and status = 'pending'
      and requested_by_user_id = auth.uid()
    )
  );

drop policy if exists "school_change_requests_update_admin" on public.school_change_requests;
create policy "school_change_requests_update_admin"
  on public.school_change_requests
  for update
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

drop policy if exists "school_change_requests_delete" on public.school_change_requests;
create policy "school_change_requests_delete"
  on public.school_change_requests
  for delete
  to authenticated
  using (
    public.is_cloud_admin()
    or (
      public.is_active_school_operator()
      and school_key = public.current_user_school_key()
      and status = 'pending'
      and requested_by_user_id = auth.uid()
    )
  );

-- RPC Atomik Persetujuan / Penolakan oleh Admin Utama
create or replace function public.review_school_change_request(
  p_request_id uuid,
  p_decision text,
  p_review_note text default ''
)
returns public.school_change_requests
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_req public.school_change_requests%rowtype;
  v_payload jsonb;
begin
  if not public.is_cloud_admin() then
    raise exception 'Hanya Admin Utama yang dapat menyetujui atau menolak pengajuan.';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Keputusan persetujuan tidak valid.';
  end if;

  select *
  into v_req
  from public.school_change_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Pengajuan tidak ditemukan.';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'Pengajuan ini sudah ditinjau sebelumnya (%).', v_req.status;
  end if;

  if p_decision = 'approved' then
    if v_req.action in ('create', 'update') then
      if v_req.after_data is null then
        raise exception 'Data perubahan kosong dan tidak dapat diterapkan.';
      end if;

      v_payload := jsonb_set(v_req.after_data, '{id}', to_jsonb(v_req.record_id), true);

      if v_req.entity_type = 'profil_sekolah' then
        if exists (
          select 1 from public.cloud_profil_sekolah
          where id = v_req.record_id and school_key <> v_req.school_key
        ) then
          raise exception 'ID Profil Sekolah sudah terdaftar milik sekolah lain.';
        end if;
        v_payload := jsonb_set(v_payload, '{namaSekolah}', to_jsonb(v_req.school_name), true);
        insert into public.cloud_profil_sekolah (
          id, school_key, nama_sekolah, payload, updated_by, updated_at
        )
        values (
          v_req.record_id, v_req.school_key, v_req.school_name, v_payload, v_uid, now()
        )
        on conflict (id) do update
        set
          school_key = excluded.school_key,
          nama_sekolah = excluded.nama_sekolah,
          payload = excluded.payload,
          updated_by = v_uid,
          updated_at = now();
      elsif v_req.entity_type = 'profil_guru' then
        if exists (
          select 1 from public.cloud_profil_guru
          where id = v_req.record_id and school_key <> v_req.school_key
        ) then
          raise exception 'ID Profil Guru sudah terdaftar milik sekolah lain.';
        end if;
        v_payload := jsonb_set(v_payload, '{asalSekolah}', to_jsonb(v_req.school_name), true);
        insert into public.cloud_profil_guru (
          id, school_key, asal_sekolah, payload, updated_by, updated_at
        )
        values (
          v_req.record_id, v_req.school_key, v_req.school_name, v_payload, v_uid, now()
        )
        on conflict (id) do update
        set
          school_key = excluded.school_key,
          asal_sekolah = excluded.asal_sekolah,
          payload = excluded.payload,
          updated_by = v_uid,
          updated_at = now();
      elsif v_req.entity_type = 'profil_tendik' then
        if exists (
          select 1 from public.cloud_profil_tendik
          where id = v_req.record_id and school_key <> v_req.school_key
        ) then
          raise exception 'ID Profil Tendik sudah terdaftar milik sekolah lain.';
        end if;
        v_payload := jsonb_set(v_payload, '{asalSekolah}', to_jsonb(v_req.school_name), true);
        insert into public.cloud_profil_tendik (
          id, school_key, asal_sekolah, payload, updated_by, updated_at
        )
        values (
          v_req.record_id, v_req.school_key, v_req.school_name, v_payload, v_uid, now()
        )
        on conflict (id) do update
        set
          school_key = excluded.school_key,
          asal_sekolah = excluded.asal_sekolah,
          payload = excluded.payload,
          updated_by = v_uid,
          updated_at = now();
      elsif v_req.entity_type = 'daftar1_siswa' then
        if exists (
          select 1 from public.cloud_daftar1_siswa
          where id = v_req.record_id and school_key <> v_req.school_key
        ) then
          raise exception 'ID Daftar 1 Siswa sudah terdaftar milik sekolah lain.';
        end if;
        v_payload := jsonb_set(v_payload, '{namaSekolah}', to_jsonb(v_req.school_name), true);
        insert into public.cloud_daftar1_siswa (
          id, school_key, nama_sekolah, payload, updated_by, updated_at
        )
        values (
          v_req.record_id, v_req.school_key, v_req.school_name, v_payload, v_uid, now()
        )
        on conflict (id) do update
        set
          school_key = excluded.school_key,
          nama_sekolah = excluded.nama_sekolah,
          payload = excluded.payload,
          updated_by = v_uid,
          updated_at = now();
      elsif v_req.entity_type = 'daftar1_guru' then
        if exists (
          select 1 from public.cloud_daftar1_guru
          where id = v_req.record_id and school_key <> v_req.school_key
        ) then
          raise exception 'ID Daftar 1 Guru sudah terdaftar milik sekolah lain.';
        end if;
        v_payload := jsonb_set(v_payload, '{namaSekolah}', to_jsonb(v_req.school_name), true);
        insert into public.cloud_daftar1_guru (
          id, school_key, nama_sekolah, payload, updated_by, updated_at
        )
        values (
          v_req.record_id, v_req.school_key, v_req.school_name, v_payload, v_uid, now()
        )
        on conflict (id) do update
        set
          school_key = excluded.school_key,
          nama_sekolah = excluded.nama_sekolah,
          payload = excluded.payload,
          updated_by = v_uid,
          updated_at = now();
      elsif v_req.entity_type = 'daftar1_tendik' then
        if exists (
          select 1 from public.cloud_daftar1_tendik
          where id = v_req.record_id and school_key <> v_req.school_key
        ) then
          raise exception 'ID Daftar 1 Tendik sudah terdaftar milik sekolah lain.';
        end if;
        v_payload := jsonb_set(v_payload, '{namaSekolah}', to_jsonb(v_req.school_name), true);
        insert into public.cloud_daftar1_tendik (
          id, school_key, nama_sekolah, payload, updated_by, updated_at
        )
        values (
          v_req.record_id, v_req.school_key, v_req.school_name, v_payload, v_uid, now()
        )
        on conflict (id) do update
        set
          school_key = excluded.school_key,
          nama_sekolah = excluded.nama_sekolah,
          payload = excluded.payload,
          updated_by = v_uid,
          updated_at = now();
      end if;
    elsif v_req.action = 'delete' then
      if v_req.entity_type = 'profil_sekolah' then
        delete from public.cloud_profil_sekolah
        where id = v_req.record_id and school_key = v_req.school_key;
      elsif v_req.entity_type = 'profil_guru' then
        delete from public.cloud_profil_guru
        where id = v_req.record_id and school_key = v_req.school_key;
      elsif v_req.entity_type = 'profil_tendik' then
        delete from public.cloud_profil_tendik
        where id = v_req.record_id and school_key = v_req.school_key;
      elsif v_req.entity_type = 'daftar1_siswa' then
        delete from public.cloud_daftar1_siswa
        where id = v_req.record_id and school_key = v_req.school_key;
      elsif v_req.entity_type = 'daftar1_guru' then
        delete from public.cloud_daftar1_guru
        where id = v_req.record_id and school_key = v_req.school_key;
      elsif v_req.entity_type = 'daftar1_tendik' then
        delete from public.cloud_daftar1_tendik
        where id = v_req.record_id and school_key = v_req.school_key;
      end if;
    end if;
  end if;

  update public.school_change_requests
  set
    status = p_decision,
    review_note = trim(coalesce(p_review_note, '')),
    reviewed_by_user_id = v_uid,
    reviewed_by_email = v_email,
    reviewed_at = now()
  where id = p_request_id
  returning * into v_req;

  return v_req;
end;
$$;

revoke all on function public.is_cloud_admin() from public;
revoke all on function public.current_user_school_key() from public;
revoke all on function public.current_user_school_name() from public;
revoke all on function public.is_active_school_operator() from public;
revoke all on function public.claim_cloud_school_account() from public;
revoke all on function public.review_school_change_request(uuid, text, text) from public;

grant execute on function public.is_cloud_admin() to authenticated;
grant execute on function public.current_user_school_key() to authenticated;
grant execute on function public.current_user_school_name() to authenticated;
grant execute on function public.is_active_school_operator() to authenticated;
grant execute on function public.claim_cloud_school_account() to authenticated;
grant execute on function public.mark_cloud_password_updated() to authenticated;
grant execute on function public.review_school_change_request(uuid, text, text) to authenticated;

-- ============================================================================
-- 4a. Tabel Sinkronisasi Data Rapat Admin -> 29 Akun Sekolah (Baca Saja)
-- ============================================================================
create table if not exists public.cloud_rapat (
  id text primary key,
  school_key text not null default '',
  school_name text not null default '',
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_rapat_school_key
  on public.cloud_rapat (school_key);

drop trigger if exists trg_cloud_rapat_updated_at on public.cloud_rapat;
create trigger trg_cloud_rapat_updated_at
  before update on public.cloud_rapat
  for each row
  execute function public.set_generic_updated_at();

grant select, insert, update, delete on table public.cloud_rapat to authenticated;
alter table public.cloud_rapat enable row level security;

drop policy if exists "cloud_rapat_select" on public.cloud_rapat;
create policy "cloud_rapat_select"
  on public.cloud_rapat
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (
      public.is_active_school_operator()
      and (school_key = '' or school_key = public.current_user_school_key())
    )
  );

drop policy if exists "cloud_rapat_write_admin" on public.cloud_rapat;
create policy "cloud_rapat_write_admin"
  on public.cloud_rapat
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

-- ============================================================================
-- 4a-2. Tabel Sinkronisasi Rekap Pembayaran Sekolah Admin -> Akun Sekolah (Baca Saja)
-- ============================================================================
create table if not exists public.cloud_rekap_pembayaran_sekolah (
  id text primary key,
  tahun integer not null,
  school_key text not null,
  nama_sekolah text not null,
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_rekap_pembayaran_school_key
  on public.cloud_rekap_pembayaran_sekolah (school_key);

create index if not exists idx_cloud_rekap_pembayaran_tahun
  on public.cloud_rekap_pembayaran_sekolah (tahun);

drop trigger if exists trg_cloud_rekap_pembayaran_updated_at on public.cloud_rekap_pembayaran_sekolah;
create trigger trg_cloud_rekap_pembayaran_updated_at
  before update on public.cloud_rekap_pembayaran_sekolah
  for each row
  execute function public.set_generic_updated_at();

grant select, insert, update, delete on table public.cloud_rekap_pembayaran_sekolah to authenticated;
alter table public.cloud_rekap_pembayaran_sekolah enable row level security;

drop policy if exists "cloud_rekap_pembayaran_select" on public.cloud_rekap_pembayaran_sekolah;
create policy "cloud_rekap_pembayaran_select"
  on public.cloud_rekap_pembayaran_sekolah
  for select
  to authenticated
  using (
    public.is_cloud_admin()
    or (
      public.is_active_school_operator()
      and school_key = public.current_user_school_key()
    )
  );

drop policy if exists "cloud_rekap_pembayaran_write_admin" on public.cloud_rekap_pembayaran_sekolah;
create policy "cloud_rekap_pembayaran_write_admin"
  on public.cloud_rekap_pembayaran_sekolah
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

-- ============================================================================
-- 4b. Tabel Sinkronisasi Admin Per Baris (Bebas Bentrok Antar Perangkat)
-- ============================================================================
create table if not exists public.cloud_admin_records (
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  entity_type text not null check (
    entity_type in (
      'transaction',
      'school',
      'media',
      'surat',
      'agenda',
      'activity_log',
      'dashboard_note',
      'daftar1_tendik',
      'daftar1_guru',
      'daftar1_siswa',
      'profil_sekolah',
      'profil_guru',
      'profil_tendik',
      'meta'
    )
  ),
  record_id text not null,
  payload jsonb not null default '{}'::jsonb,
  is_deleted boolean not null default false,
  device_label text not null default '',
  sync_token text not null default '',
  client_updated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_user_id, entity_type, record_id)
);

create index if not exists idx_cloud_admin_records_owner_updated
  on public.cloud_admin_records (owner_user_id, client_updated_at desc);

grant select, insert, update, delete on table public.cloud_admin_records to authenticated;
alter table public.cloud_admin_records enable row level security;

drop policy if exists "cloud_admin_records_all_admin" on public.cloud_admin_records;
create policy "cloud_admin_records_all_admin"
  on public.cloud_admin_records
  for all
  to authenticated
  using (
    public.is_cloud_admin() and owner_user_id = auth.uid()
  )
  with check (
    public.is_cloud_admin() and owner_user_id = auth.uid()
  );

drop trigger if exists trg_cloud_admin_records_updated_at on public.cloud_admin_records;
create trigger trg_cloud_admin_records_updated_at
  before update on public.cloud_admin_records
  for each row execute function public.set_generic_updated_at();

-- ============================================================================
-- 4c. Template Format Resmi Daftar I (Upload Admin -> Acuan Download Sekolah)
-- ============================================================================
create table if not exists public.cloud_daftar1_templates (
  id text primary key,
  file_name text not null,
  mime_type text not null default 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  size_bytes integer not null default 0,
  file_base64 text not null,
  sheet_names jsonb not null default '[]'::jsonb,
  uploaded_by_email text not null default '',
  uploaded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_cloud_daftar1_templates_updated_at on public.cloud_daftar1_templates;
create trigger trg_cloud_daftar1_templates_updated_at
  before update on public.cloud_daftar1_templates
  for each row execute function public.set_generic_updated_at();

grant select, insert, update, delete on table public.cloud_daftar1_templates to authenticated;
alter table public.cloud_daftar1_templates enable row level security;

drop policy if exists "cloud_daftar1_templates_select" on public.cloud_daftar1_templates;
create policy "cloud_daftar1_templates_select"
  on public.cloud_daftar1_templates
  for select
  to authenticated
  using (
    public.is_cloud_admin() or public.is_active_school_operator()
  );

drop policy if exists "cloud_daftar1_templates_write_admin" on public.cloud_daftar1_templates;
create policy "cloud_daftar1_templates_write_admin"
  on public.cloud_daftar1_templates
  for all
  to authenticated
  using (public.is_cloud_admin())
  with check (public.is_cloud_admin());

-- ============================================================================
-- 5. Aktifkan Supabase Realtime untuk Sinkronisasi Instan 29 Sekolah & Admin
-- ============================================================================
do $$
declare
  t text;
  tables text[] := array[
    'app_user_backups',
    'cloud_admin_records',
    'cloud_school_accounts',
    'cloud_profil_sekolah',
    'cloud_profil_guru',
    'cloud_profil_tendik',
    'cloud_daftar1_siswa',
    'cloud_daftar1_guru',
    'cloud_daftar1_tendik',
    'cloud_rapat',
    'cloud_rekap_pembayaran_sekolah',
    'cloud_daftar1_templates',
    'school_change_requests'
  ];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array tables loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
exception
  when others then
    null;
end $$;
