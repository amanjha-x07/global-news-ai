# WorldBrief Phase 1 — Real News Foundation

Status: implementation plan (not a claim that these features are live).

## Audit snapshot

Repository: `amanjha-x07/global-news-ai`
Default branch: `main`
Audited head: `5d4eb70026f09998c9c1402d6e8ccec10b633293`

### Existing foundation verified in source
- Next.js 15, React 19, TypeScript, Tailwind CSS.
- Supabase browser client and authenticated user profiles.
- Profile fields used by the app: display name, country code, preferred language, interests.
- Existing tables: `profiles`, `publishers`, `news_articles`, `saved_articles`.
- RLS policies in the checked-in initial migration restrict profile and saved-article rows to their owner; public article/publisher metadata is read-only to clients.
- Trending and Newspaper pages query `news_articles` using the signed-in user's country and language.
- Newspaper date selection exists; archive results depend on stored historical rows.
- `.env.example` contains placeholders, and `.gitignore` excludes local env files.
- The audited commit had a successful Vercel status at audit time.

### Gaps and risks found
- No news provider, RSS ingestion worker, scheduled job, or server-side ingestion API exists in the inspected repository.
- No real content is guaranteed to appear until permitted news records are ingested.
- Trending currently sorts by `is_breaking` and publication time; it is not engagement/popularity-ranked.
- Newspaper date filtering uses UTC day boundaries; product requirements should decide the edition timezone before launch.
- The homepage labels the reading desk as a preview and says live publisher feeds are not connected.
- `news_articles` currently has a publisher+canonical URL uniqueness constraint, but no ingestion idempotency/job-run tracking or explicit provider attribution/retention workflow.
- Current migration is an initial schema; production changes must be added as new migrations and tested against the existing live database, not blindly rerun.
- No automated test, CI workflow, monitoring, rate limiting, or load-test configuration was found in the inspected tree.
- No news-provider credentials or AI/audio provider credentials were inspected or requested. Do not add secrets to GitHub.

## Phase 1 goal

Deliver a reliable, licensed, country/language-aware news foundation before building AI summaries, StoryLens, or BriefCast on top of it.

## Proposed architecture

1. Provider adapters: one adapter per approved API/RSS source; each adapter maps external records into a common internal article format.
2. Server-only ingestion: scheduled/background execution; never ingest from the user's browser or on every page view.
3. Normalize: validate title, canonical URL, publisher, language, country, publication time and permitted content fields.
4. Deduplicate: upsert using a stable provider identity or publisher + canonical URL; preserve separate publisher reports.
5. Persist: store only licensed fields and record license/usage metadata and source attribution.
6. Serve: paginated server-side feed queries with country, language, category and date filters.
7. Operate: record job runs, last successful fetch, provider errors and freshness.

## Proposed additive database changes

Create a new reviewed migration; do not modify or rerun the already-applied initial migration.

- `news_ingestion_sources`: provider/source configuration metadata, enabled state and permitted refresh settings. No secret values in rows.
- `news_ingestion_runs`: start/end time, status, records fetched/inserted/updated/skipped and safe error summary.
- `news_articles` additions, only where supported by the chosen provider: provider item ID, source attribution metadata, updated timestamp, and ingestion source reference.
- Add indexes for the exact feed filters and stable deduplication key after reviewing query plans.
- Keep provider credentials in server-side deployment secrets, never in public tables or client bundles.

The exact schema depends on the selected provider's contract and cannot be finalized before licensing and API field review.

## Feed behavior

### My Country
- Use the user's saved country and language.
- Provide category filters and cursor pagination.
- Display publisher, publication time, original link and last-updated/fetched context where appropriate.

### Global
- Include only supported countries/languages with available provider coverage.
- Make coverage limitations visible; do not imply worldwide completeness.

### Trending
- Phase 1: label it honestly as latest/breaking until engagement data exists.
- A future popularity score must use transparent, abuse-resistant signals and must not be presented as objective importance.

### Newspaper and Archive
- Use a clearly defined edition timezone (product decision required; likely the user's selected region).
- Support date, category and publisher filters with pagination.
- Historical coverage depends on provider retention/licensing and actual stored records.

## Implementation sequence

1. Confirm news-provider candidate(s), supported countries/languages, content rights, attribution, rate limits, retention and cost.
2. Add provider-neutral types and server-only provider adapter.
3. Add the additive migration for source/run metadata and required indexes.
4. Build an authenticated/secret-protected ingestion job endpoint or scheduled worker; validate requests and add rate limits.
5. Add safe upsert/deduplication and ingestion-run logging.
6. Add server-side feed query endpoints and cursor pagination.
7. Connect Trending and Newspaper to the server feed; retain clear empty/error states.
8. Add unit/integration tests for normalization, deduplication, permissions, pagination, date boundaries and provider failures.
9. Verify production deployment and test with a small permitted source dataset before expanding.

## Acceptance criteria

- A provider record is imported only when its terms permit the fields and retention used.
- Re-running an ingestion job does not create duplicate rows.
- Two publishers reporting the same event remain separately accessible.
- User country/language preferences filter the feed correctly.
- Feed pages are paginated and do not expose private profile data.
- The browser never receives provider secrets.
- Provider failure does not crash the homepage; users see a useful stale/empty/error state.
- Trending is not described as popularity-ranked until a tested ranking signal exists.
- Archive dates use a documented edition timezone.
- Build, typecheck, authorization tests and deployment checks pass before announcing completion.

## Not included in Phase 1

StoryLens AI analysis, evidence/fact-check automation, BriefCast audio generation, Campus Brief personalization, magazines, video/podcasts and push notifications. These depend on a dependable content foundation and will be separate phases.

## Decisions required before coding provider integration

- Which provider(s) and their written usage terms?
- Initial launch coverage: India only or a limited set of countries?
- Initial languages: English and Hindi, then expansion?
- Budget and rate limits for a student-built prototype?
- Edition timezone and archive retention policy?

No credentials are requested in this document. Configure provider secrets privately in the deployment environment after the provider is selected.
