-- Add a reader-selected city to their WorldBrief profile.
-- Apply this migration in the Supabase SQL Editor before deploying code that reads city_name.

begin;

alter table public.profiles
  add column if not exists city_name text;

alter table public.profiles
  add constraint profiles_city_name_length
  check (city_name is null or length(trim(city_name)) between 1 and 100);

commit;
