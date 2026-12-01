-- SAID RUN 2026 — Skema Database Supabase (Profiles dengan Role Peserta/Admin & Galeri Foto BIB)
-- Jalankan seluruh skrip ini di SQL Editor dashboard Supabase Anda.

-- 1. Tabel Profil Pengguna (sinkron dengan Supabase Auth + Role Peserta/Admin)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text default '',
  role text not null default 'peserta' check (role in ('peserta', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Pastikan kolom role tersedia jika tabel profiles sudah dibuat sebelumnya
alter table public.profiles
  add column if not exists role text not null default 'peserta';

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check check (role in ('peserta', 'admin'));

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id and role = 'peserta');

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- Helper cek apakah pengguna adalah admin (dari tabel profiles atau app_metadata)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or exists (
      select 1
      from public.profiles
      where id = auth.uid()
        and role = 'admin'
    );
$$;

-- Trigger otomatis membuat profil peserta saat user baru mendaftar
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role text;
begin
  assigned_role := case
    when (new.raw_app_meta_data ->> 'role') = 'admin' then 'admin'
    else 'peserta'
  end;

  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    assigned_role
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email,
        phone = excluded.phone,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Tabel Galeri Foto BIB (Photo Tagging)
create table if not exists public.bib_photos (
  id uuid primary key default gen_random_uuid(),
  stage text not null check (stage in ('start', 'rute', 'finish')),
  title text not null,
  captured_time text not null,
  image_url text not null,
  object_position text not null default 'object-center'
    check (object_position in ('object-top', 'object-left', 'object-right', 'object-center')),
  alt text not null,
  bibs text[] not null default '{}',
  runner_name text default 'Peserta SAID RUN 2026',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_bib_photos_bibs_gin
  on public.bib_photos using gin (bibs);

create index if not exists idx_bib_photos_stage
  on public.bib_photos (stage);

alter table public.bib_photos enable row level security;

drop policy if exists "bib_photos_public_read" on public.bib_photos;
create policy "bib_photos_public_read"
  on public.bib_photos for select
  using (true);

drop policy if exists "bib_photos_authenticated_insert" on public.bib_photos;
create policy "bib_photos_authenticated_insert"
  on public.bib_photos for insert
  to authenticated
  with check (auth.uid() = created_by or created_by is null or public.is_admin());

drop policy if exists "bib_photos_admin_delete" on public.bib_photos;
create policy "bib_photos_admin_delete"
  on public.bib_photos for delete
  to authenticated
  using (public.is_admin());

-- 3. Tabel Pendaftaran & Pembayaran Peserta (Registrations)
create table if not exists public.registrations (
  id text primary key,
  user_id uuid unique not null references auth.users(id) on delete cascade,
  bib text,
  token text,
  trx_id text not null,
  full_name text not null,
  bib_name text not null,
  email text not null,
  identity_number text not null default '-',
  phone text not null,
  community text not null,
  category text not null check (category in ('5k', '10k')),
  tier text not null check (tier in ('civitas', 'alumni', 'umum')),
  jersey_size text not null check (jersey_size in ('S', 'M', 'L', 'XL')),
  emergency_name text not null,
  emergency_relation text not null,
  emergency_phone text not null,
  blood_type text not null check (blood_type in ('A', 'B', 'AB', 'O')),
  medical_history text not null default 'Tidak ada.',
  has_insurance boolean not null default false,
  promo_code text not null default '',
  total_amount integer not null,
  paid_amount integer not null default 0,
  status text not null default 'Menunggu Pembayaran'
    check (status in ('Terverifikasi', 'Perlu Pemeriksaan', 'Menunggu Pembayaran', 'Ditolak')),
  payment_note text,
  race_pack_claimed boolean not null default false,
  race_pack_claimed_at text,
  chip_time text,
  rank text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.registrations enable row level security;

drop policy if exists "registrations_select_own_or_admin" on public.registrations;
create policy "registrations_select_own_or_admin"
  on public.registrations for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "registrations_insert_own" on public.registrations;
create policy "registrations_insert_own"
  on public.registrations for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "registrations_admin_update" on public.registrations;
create policy "registrations_admin_update"
  on public.registrations for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 4. Tabel Pengajuan Perubahan Data Peserta
create table if not exists public.change_requests (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  participant_id text not null,
  participant_name text not null,
  bib text not null,
  field text not null check (field in ('jerseySize', 'category')),
  field_label text not null,
  old_value text not null,
  new_value text not null,
  status text not null default 'Menunggu' check (status in ('Menunggu', 'Disetujui', 'Ditolak')),
  created_at text not null
);

alter table public.change_requests enable row level security;

drop policy if exists "change_requests_select_own_or_admin" on public.change_requests;
create policy "change_requests_select_own_or_admin"
  on public.change_requests for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- ============================================================================
-- 5. CARA MENDAFTARKAN / MENJADIKAN AKUN ADMIN LANGSUNG DI SUPABASE:
--    Langkah A: Buat user admin di Supabase Dashboard -> Authentication -> Users -> Add user
--               (centang "Auto Confirm User" agar langsung aktif).
--    Langkah B: Jalankan query di bawah (ganti 'admin@saidrun.uinsaid.ac.id' dengan email admin Anda):
--
-- update public.profiles
-- set role = 'admin'
-- where email = 'admin@saidrun.uinsaid.ac.id';
--
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
-- where email = 'admin@saidrun.uinsaid.ac.id';
-- ============================================================================
