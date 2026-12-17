-- WorldBrief AI Newsroom: editorial drafts and evidence records.
-- Server-only table. AI output is never published merely because generation succeeded.

begin;

create table if not exists public.newsroom_drafts (
  id uuid primary key default gen_random_uuid(),
  story_key text not null unique,
  headline text not null,
  dek text,
  body_markdown text not null,
  language_code text not null check (language_code in ('en', 'hi')),
  category text,
  verification_status text not null default 'needs_review'
    check (verification_status in ('unverified', 'developing', 'corroborated', 'disputed', 'needs_review')),
  editorial_status text not null default 'draft'
    check (editorial_status in ('draft', 'needs_review', 'approved', 'published', 'rejected')),
  source_refs jsonb not null default '[]'::jsonb
    check (jsonb_typeof(source_refs) = 'array'),
  claims jsonb not null default '[]'::jsonb
    check (jsonb_typeof(claims) = 'array'),
  editor_notes text,
  model_provider text,
  model_name text,
  generated_at timestamptz not null default now(),
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists newsroom_drafts_status_created_idx
  on public.newsroom_drafts (editorial_status, created_at desc);

create index if not exists newsroom_drafts_language_published_idx
  on public.newsroom_drafts (language_code, published_at desc nulls last);

alter table public.newsroom_drafts enable row level security;
revoke all on table public.newsroom_drafts from public, anon, authenticated;

comment on table public.newsroom_drafts is
  'Server-only AI newsroom drafts. Source references and claims are retained for editorial review; generation does not imply approval or publication.';

commit;
