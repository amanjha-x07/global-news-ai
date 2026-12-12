# Global News AI

An AI-powered personalized global news and information platform. The product vision is to help people explore news by country, topic and language, with source transparency and clear context.

## Current status

**Foundation scaffold only.** The current homepage is a product preview. It does not yet fetch live news, authenticate users, or provide AI-generated summaries. Demo cards are explicitly illustrative and must not be presented as current events.

## Planned experience

- My Country and Global news feeds
- Country, language and topic preferences
- Dedicated sections for education, government jobs, competitive exams and current affairs
- Publisher-attributed articles with original links and publication times
- AI-assisted summaries, translation and explainers
- Multiple publisher perspectives, corrections and transparent verification labels
- Accessible reading and audio options

## Proposed stack

- Next.js 15 + React 19 + TypeScript
- Tailwind CSS
- Authentication and database provider to be selected after security and pricing review
- Licensed news APIs, publisher feeds and RSS sources where permitted
- AI provider accessed only from server-side code

## Run locally

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Environment variables

Do not commit secrets. A future integration should document required variables in `.env.example`; real credentials belong only in deployment secret settings.

## Development principles

1. Never claim a story is verified solely because an AI model says so.
2. Show publisher, original URL, publication time and corrections where available.
3. Preserve individual publisher articles; group related coverage without silently deleting sources.
4. Respect provider licenses, rate limits, attribution and copyright.
5. Keep API keys server-side; validate inputs and protect authenticated routes.
6. Test authentication, authorization, data access and deployment before public launch.

## Roadmap

1. Foundation and responsive interface
2. Authentication and user preferences
3. Authorized news ingestion and country/topic feeds
4. AI summaries and translation with source-grounded output
5. Verification workflow, search, bookmarks and accessibility
6. Automated tests, security review and production deployment
