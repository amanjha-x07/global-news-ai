# Security-First Architecture

> Status: design document. These controls are requirements, not proof that the application is already secured or production-ready.

## Security goals

- Protect account credentials, sessions, profile preferences, and saved content.
- Ensure each signed-in user can access only their own private data.
- Keep provider credentials and AI/news API keys out of browser bundles and Git history.
- Make ingestion and public news endpoints resilient to abuse and traffic spikes.
- Preserve news source attribution and licensed-content boundaries.

## Authentication

Initial sign-in methods:
- Google sign-in through a trusted identity provider.
- Email one-time passcode (OTP).

Implementation requirements:
- Use a managed authentication provider; do not create a custom password store.
- Validate identity tokens on the server for protected operations.
- Use secure, HTTP-only, same-site cookies for server-managed sessions where applicable.
- Enforce session expiry and safe sign-out/revocation behavior.
- Do not add SMS/mobile OTP in the initial release.

## Authorization and private data

- Enforce authorization on the server and in database row-level security (RLS).
- Every user-owned row must be scoped to the authenticated user ID.
- Never trust a user ID supplied by the browser as proof of ownership.
- Public news metadata may be readable publicly; profiles, preferences, and saved items remain private.
- Test both allowed and denied access paths, including attempts to read or modify another user's rows.

## Transport, secrets, and encryption

- Require HTTPS/TLS in production.
- Use the hosting/database provider's encryption-at-rest controls and document their scope.
- Store secrets only in deployment secret managers / server environment variables.
- Never commit API keys, service-role keys, OAuth client secrets, or private tokens.
- Never expose database service-role credentials or privileged keys to client-side code.
- Do not claim end-to-end encryption: ordinary news feeds and server-side processing do not provide it.

## API and abuse protection

- Validate and normalize all external and user input on the server.
- Apply rate limits to authentication, search, AI generation, and write endpoints.
- Add request-size limits, safe error responses, and abuse monitoring.
- Use least-privilege database roles and rotate credentials if exposure is suspected.
- Keep dependency updates and vulnerability checks in CI.

## News ingestion and archive integrity

- Run ingestion in scheduled/background jobs, not on every page request.
- Store publisher, canonical URL, publication time, fetch time, language, country, and license/usage metadata.
- Retain each publisher article as its own record; clustering related coverage must never delete or hide source records.
- Store only content that the source/API license permits; otherwise retain permitted metadata/excerpts and link to the publisher.
- Use pagination and indexes for date, country, category, publisher, and canonical URL.
- Show last successful update time and ingestion errors to operators.

## Reliability and scale

- Use CDN caching for public feeds and static assets.
- Use database connection pooling, indexed queries, cursor pagination, and background queues.
- Add monitoring, alerting, backups, restore drills, and operational limits.
- Load-test realistic traffic before making capacity claims.
- Scale hosting/database tiers based on measured concurrency, query load, and provider limits.

## Required verification before public launch

- [ ] Google sign-in and email OTP work in production configuration.
- [ ] RLS tests prove users cannot read or modify another user's private rows.
- [ ] No secrets are present in the repository or browser bundle.
- [ ] HTTPS, secure session settings, and production redirect URLs are verified.
- [ ] Rate limits and input validation are tested.
- [ ] Dependency/security checks run in CI.
- [ ] Backups and restore procedure are tested.
- [ ] News API/RSS terms and retention rights are reviewed.
- [ ] Load and failure tests are completed; measured limits are documented.
- [ ] Privacy policy and data deletion/export process are prepared.

## Current implementation status

This repository is currently an early product preview. Authentication, database authorization/RLS, encrypted production storage configuration, rate limiting, scheduled ingestion, monitoring, and load testing are not implemented merely by adding this document. Each item must be implemented and verified before describing the service as production-secure.
