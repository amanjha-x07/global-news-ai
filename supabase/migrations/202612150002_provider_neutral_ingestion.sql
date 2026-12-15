-- WorldBrief: provider-neutral ingestion and rights-aware archive foundation.
-- Additive only: preserves the initial schema and existing RLS policies.
-- Apply in Supabase SQL Editor after reviewing. No credentials are stored here.

begin;

-- Rights must be explicitly reviewed before provider-supplied metadata is archived.
alter table public.publishers
  add column if not exists source_provider text,
  add column if not exists source_terms_url text,
  add column if not exists storage_permission text not null default 'unverified',
  add column if not exists metadata_retention_days integer,
  add column if not exists rights_reviewed_at timestamptz;

alter table public.publishers
  drop constraint if exists publishers_storage_permission_check;
alter table public.publishers
  add constraint publishers_storage_permission_check
  check (storage_permission in (
    'unverified',
    'cache_only',
    'permanent_metadata',
    'licensed_excerpt',
    'licensed_full_text'
  ));

alter table public.publishers
  drop constraint if exists publishers_metadata_retention_days_check;
alter table public.publishers
  add constraint publishers_metadata_retention_days_check
  check (metadata_retention_days is null or metadata_retention_days > 0);

create index if not exists publishers_source_provider_idx
  on public.publishers (source_provider)
  where source_provider is not null;

-- Provider item IDs are optional; canonical publisher URL remains the primary
-- deduplication key so separate publishers' coverage stays separate.
alter table public.news_articles
  add column if not exists provider_item_id text,
  add column if not exists source_provider text;

create unique index if not exists news_articles_provider_item_unique
  on public.news_articles (source_provider, provider_item_id)
  where source_provider is not null and provider_item_id is not null;

create index if not exists news_articles_language_date_idx
  on public.news_articles (language_code, published_at desc nulls last);

-- Server-side ingestion audit. No client-facing policies or grants are added.
create table if not exists public.news_ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  status text not null default 'running',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  fetched_count integer not null default 0,
  inserted_count integer not null default 0,
  updated_count integer not null default 0,
  skipped_count integer not null default 0,
  error_count integer not null default 0,
  error_summary text,
  constraint news_ingestion_runs_status_check
    check (status in ('running', 'succeeded', 'partial', 'failed')),
  constraint news_ingestion_runs_counts_nonnegative
    check (
      fetched_count >= 0 and inserted_count >= 0 and updated_count >= 0
      and skipped_count >= 0 and error_count >= 0
    )
);

create index if not exists news_ingestion_runs_started_at_idx
  on public.news_ingestion_runs (started_at desc);

alter table public.news_ingestion_runs enable row level security;
revoke all on table public.news_ingestion_runs from public, anon, authenticated;

-- Existing publishers/news_articles RLS remains read-only for clients.
-- Do not ingest or permanently retain a publisher's data until its rights
-- record has been reviewed and permits the exact fields and retention period.
commit;
