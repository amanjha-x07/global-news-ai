# WorldBrief — Scalability and Reliability Plan

## Current safeguards in code

- News provider requests run only on the server; the provider key is never sent to the browser.
- The news API requires a valid Supabase user session.
- Provider requests have a 12-second timeout and normalize only headline metadata and original publisher links.
- Global English and Hindi provider results are cached through the Next.js Data Cache for five minutes. Readers of the same language reuse the shared cached result instead of making one paid provider request per page view.
- The API returns controlled 401, 422, 429, 502 and 503 responses rather than exposing provider errors or credentials.
- Supabase row-level security remains the boundary for private profile and saved-article data.
- TypeScript checks run on pushes and pull requests.

## Important current limits

This repository is not yet certified for millions of simultaneous users. A successful deployment or typecheck is not a capacity test. The current deployment still depends on the selected Vercel and Supabase plans, their quotas, region, database connection capacity, provider limits and configured secrets.

The five-minute cache reduces upstream news-provider traffic, but it does not by itself rate-limit every incoming HTTP request, protect against bot traffic, or guarantee that simultaneous cold-cache requests are coalesced. Do not describe the current system as million-user ready.

## Target production architecture

1. **CDN and edge protection**
   - Serve static assets and public media through the CDN.
   - Enable platform WAF/bot protection and request-size limits.
   - Apply distributed rate limits to authentication, search, AI and write endpoints.
   - Do not use process-local memory as the only rate limiter on serverless infrastructure.

2. **News ingestion separated from readers**
   - A scheduled worker fetches provider data on a controlled schedule.
   - Readers never call the news provider directly.
   - The worker validates, normalizes, deduplicates and stores only permitted metadata.
   - Use idempotency keys, bounded batches, retry with exponential backoff and jitter, and a dead-letter/error record.
   - Prevent overlapping ingestion jobs with a distributed lock or database lease.
   - Preserve publisher attribution and original URLs; never store full publisher text or images unless the applicable licence explicitly allows it.

3. **Read path**
   - Serve feeds from the database/cache, not from a third-party provider on every request.
   - Use cursor pagination with a strict maximum page size.
   - Add composite indexes based on measured feed queries.
   - Keep user-specific data out of shared caches. Shared cached data must be language/edition scoped and contain no private profile information.
   - Consider a dedicated read replica or managed cache only after real traffic measurements justify it.

4. **Database and connection safety**
   - Keep row-level security enabled and test it for every user-owned table.
   - Use the Supabase connection pooler correctly for serverless workloads.
   - Keep transactions short; avoid unbounded queries and N+1 reads.
   - Add backups, point-in-time recovery and a tested restore procedure before production launch.
   - Use least-privilege server credentials. Service-role credentials must remain server-only and must never enter client bundles, GitHub, logs or screenshots.

5. **Reliability and observability**
   - Track request latency, error rate, provider quota, cache hit rate, database connections, query latency and ingestion freshness.
   - Add structured logs with request IDs; never log access tokens, API keys or private user data.
   - Alert on sustained error/latency thresholds and stale news ingestion.
   - Use graceful degradation: show the last permitted cached edition when the provider is unavailable, with a visible update timestamp.
   - Define backup, recovery and incident-response procedures.

6. **Capacity validation**
   - Establish a baseline with a small synthetic dataset.
   - Load-test in stages (for example 50, 100, 250, 500 and 1,000 virtual users) against a staging environment, then increase only when latency, error rate and database headroom remain healthy.
   - Test burst traffic, cold cache, provider outage, database slowdown, retry storms and abusive clients.
   - Set explicit service objectives before claiming a supported concurrency level.
   - Never run high-volume load tests against the live site or a third-party news provider without permission and a controlled budget.

## Release gates before public growth

- [ ] Distributed rate limiting and bot protection configured.
- [ ] Scheduled ingestion worker with lock, idempotency and bounded retries.
- [ ] Database indexes verified with query plans and realistic data.
- [ ] Cursor pagination and maximum page sizes enforced.
- [ ] Monitoring, alerts, backups and restore drill completed.
- [ ] Security tests cover RLS, auth, secrets and abuse paths.
- [ ] Staging load tests completed and documented.
- [ ] Vercel, Supabase and provider plans/quotas reviewed for the expected traffic.
- [ ] A rollback procedure is documented and tested.

## Honest launch position

The current project is an early foundation with authenticated news access and a shared five-minute provider cache. It is suitable for continued development and controlled testing, not a claim of million-user capacity. Scale should be increased in measured stages, with infrastructure and provider quotas upgraded before demand exceeds tested limits.
