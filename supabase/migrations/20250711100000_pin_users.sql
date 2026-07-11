-- PIN-based staff users (no Supabase Auth linkage)
-- id, name, phone, role, pin_hash, created_at

alter table if exists public.users
  drop constraint if exists users_id_fkey;

alter table if exists public.users
  drop column if exists email;

alter table if exists public.users
  add column if not exists pin_hash text;

-- If migrating from password_hash column name
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'users' and column_name = 'password_hash'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'users' and column_name = 'pin_hash'
  ) then
    alter table public.users rename column password_hash to pin_hash;
  end if;
end $$;

alter table if exists public.users
  alter column pin_hash set not null;

-- Standalone UUID primary key when not tied to auth.users
alter table if exists public.users
  alter column id set default gen_random_uuid();
