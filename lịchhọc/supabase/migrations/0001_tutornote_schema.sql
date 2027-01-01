-- TutorNote optional Supabase schema migration
-- Run only when enabling optional cloud sync parallel to Local-First TutorNoteDB.
-- Security: Every user-owned table enforces RLS using auth.uid().
-- Privacy: `shared_timetables` intentionally excludes `private_notes`, `bank_info`, QR info, and `billable`.

create extension if not exists "pgcrypto";

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  active_role text not null default 'student' check (active_role in ('center', 'freelance', 'student')),
  ui_prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- 2. schedules
create table if not exists public.schedules (
  id text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  subject text not null default '',
  layer text not null default 'class_session' check (layer in ('class_session', 'study_block')),
  category text not null default 'official' check (category in ('official', 'extra', 'self_study')),
  date date not null,
  start_time text not null,
  end_time text not null,
  location text,
  goal text,
  homework text,
  private_notes text,
  color text,
  custom_color text,
  card_style text,
  sticker text,
  billable boolean not null default false,
  fee_per_session integer,
  updated_at timestamptz not null default now()
);

create index if not exists idx_schedules_owner_date on public.schedules (owner_id, date);
alter table public.schedules enable row level security;

create policy "schedules_select_own" on public.schedules
  for select using (auth.uid() = owner_id);
create policy "schedules_insert_own" on public.schedules
  for insert with check (auth.uid() = owner_id);
create policy "schedules_update_own" on public.schedules
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "schedules_delete_own" on public.schedules
  for delete using (auth.uid() = owner_id);

-- 3. students
create table if not exists public.students (
  id text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'tuition_profile' check (kind in ('tuition_profile', 'event_student')),
  name text not null,
  class_type text check (class_type in ('one_on_one', 'group')),
  rate_type text check (rate_type in ('per_session', 'per_hour')),
  unit_rate integer not null default 0,
  phone_or_parent text,
  notes text,
  meta jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_students_owner on public.students (owner_id);
alter table public.students enable row level security;

create policy "students_select_own" on public.students
  for select using (auth.uid() = owner_id);
create policy "students_insert_own" on public.students
  for insert with check (auth.uid() = owner_id);
create policy "students_update_own" on public.students
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "students_delete_own" on public.students
  for delete using (auth.uid() = owner_id);

-- 4. attendance_logs
create table if not exists public.attendance_logs (
  id text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  event_id text not null,
  date date not null,
  kind text not null check (kind in ('session', 'student', 'student_progress')),
  student_id text,
  status text not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_attendance_owner_event on public.attendance_logs (owner_id, event_id);
alter table public.attendance_logs enable row level security;

create policy "attendance_select_own" on public.attendance_logs
  for select using (auth.uid() = owner_id);
create policy "attendance_insert_own" on public.attendance_logs
  for insert with check (auth.uid() = owner_id);
create policy "attendance_update_own" on public.attendance_logs
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "attendance_delete_own" on public.attendance_logs
  for delete using (auth.uid() = owner_id);

-- 5. invoices
create table if not exists public.invoices (
  id text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  paid boolean not null default false,
  charge_unexcused boolean,
  bank_info jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_invoices_owner on public.invoices (owner_id);
alter table public.invoices enable row level security;

create policy "invoices_select_own" on public.invoices
  for select using (auth.uid() = owner_id);
create policy "invoices_insert_own" on public.invoices
  for insert with check (auth.uid() = owner_id);
create policy "invoices_update_own" on public.invoices
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "invoices_delete_own" on public.invoices
  for delete using (auth.uid() = owner_id);

-- 6. shared_timetables (sanitized read-only snapshots ONLY — NO private_notes, NO QR/bank info, NO billable)
create table if not exists public.shared_timetables (
  slug text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  label text not null,
  week_start_iso date not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  expires_at timestamptz
);

create index if not exists idx_shared_timetables_owner on public.shared_timetables (owner_id);
alter table public.shared_timetables enable row level security;

-- Public can ONLY read active (non-revoked, non-expired) shared timetable snapshots by slug
create policy "shared_timetables_public_read_active" on public.shared_timetables
  for select using (
    revoked_at is null
    and (expires_at is null or expires_at > now())
  );

-- Owners manage (create, revoke, delete) only their own shared links
create policy "shared_timetables_insert_own" on public.shared_timetables
  for insert with check (auth.uid() = owner_id);
create policy "shared_timetables_update_own" on public.shared_timetables
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "shared_timetables_delete_own" on public.shared_timetables
  for delete using (auth.uid() = owner_id);
