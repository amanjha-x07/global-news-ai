-- Global News AI: initial Supabase schema
-- Apply in a fresh Supabase project's SQL Editor after reviewing this migration.
-- This file contains no credentials and does not configure a live project.

begin;

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  country_code char(2),
  preferred_language text not null default 'en',
  interests text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_country_code_format check (
    country_code is null or country_code ~ '^[A-Z]{2}$'
  )
);

create table if not exists public.publishers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website_url text not null,
  country_code char(2),
  language_code text,
  created_at timestamptz not null default now(),
  constraint publishers_name_nonempty check (length(trim(name)) > 0)
);

create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  publisher_id uuid not null references public.publishers(id) on delete restrict,
  title text not null,
  summary text,
  canonical_url text not null,
  image_url text,
  country_code char(2),
  language_code text,
  category text,
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  content_license text not null default 'metadata_only',
  is_breaking boolean not null default false,
  created_at timestamptz not null default now(),
  constraint news_articles_url_nonempty check (length(trim(canonical_url)) > 0),
  constraint news_articles_title_nonempty check (length(trim(title)) > 0),
  constraint news_articles_license check (
    content_license in ('metadata_only', 'licensed_excerpt', 'licensed_full_text')
  ),
  constraint news_articles_publisher_url_unique unique (publisher_id, canonical_url)
);

create table if not exists public.saved_articles (
  user_id uuid not null references auth.users(id) on delete cascade,
  article_id uuid not null references public.news_articles(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, article_id)
);

create index if not exists news_articles_published_at_idx
  on public.news_articles (published_at desc nulls last, id);
create index if not exists news_articles_country_category_date_idx
  on public.news_articles (country_code, category, published_at desc nulls last);
create index if not exists news_articles_publisher_date_idx
  on public.news_articles (publisher_id, published_at desc nulls last);
create index if not exists news_articles_fetched_at_idx
  on public.news_articles (fetched_at desc);
create index if not exists saved_articles_user_saved_idx
  on public.saved_articles (user_id, saved_at desc);
create index if not exists profiles_interests_idx
  on public.profiles using gin (interests);

alter table public.profiles enable row level security;
alter table public.publishers enable row level security;
alter table public.news_articles enable row level security;
alter table public.saved_articles enable row level security;

-- A signed-in user can read and modify only their own profile.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Publisher and article metadata are publicly readable. Client writes are not allowed.
-- A protected server-side ingestion worker must own publisher/article writes.
drop policy if exists "publishers_public_read" on public.publishers;
create policy "publishers_public_read" on public.publishers
  for select to anon, authenticated using (true);

drop policy if exists "news_articles_public_read" on public.news_articles;
create policy "news_articles_public_read" on public.news_articles
  for select to anon, authenticated using (true);

-- Users can manage only their own saved-article rows.
drop policy if exists "saved_articles_select_own" on public.saved_articles;
create policy "saved_articles_select_own" on public.saved_articles
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "saved_articles_insert_own" on public.saved_articles;
create policy "saved_articles_insert_own" on public.saved_articles
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "saved_articles_delete_own" on public.saved_articles;
create policy "saved_articles_delete_own" on public.saved_articles
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Explicit grants are required because automatic API grants were intentionally disabled.
-- Remove broad/default table privileges, then grant only the operations used by the app.
grant usage on schema public to anon, authenticated;

revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.publishers from public, anon, authenticated;
revoke all on table public.news_articles from public, anon, authenticated;
revoke all on table public.saved_articles from public, anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select on table public.publishers to anon, authenticated;
grant select on table public.news_articles to anon, authenticated;
grant select, insert, delete on table public.saved_articles to authenticated;

commit;

-- Verification ideas (run manually in Supabase SQL Editor using test users):
-- 1. User A cannot select/update User B's profile.
-- 2. User A cannot select/delete User B's saved_articles rows.
-- 3. Anonymous users can read publisher/article metadata but cannot write it.
-- 4. Two publishers covering one event produce two distinct news_articles rows.
-- 5. Check indexes with EXPLAIN (ANALYZE, BUFFERS) on realistic archive queries.
