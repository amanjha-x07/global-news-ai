# 🌍 Global News AI

### One world. Every perspective. News that makes sense.

**Global News AI** is an AI-powered global news and information platform concept designed to help people explore the world through country-aware, interest-based and multilingual news experiences.

Our vision is simple: make trustworthy information easier to discover, understand and compare — while keeping original publishers, sources and context visible.

---

## ✨ Product vision

A single place to explore:

- **My Country** — news connected to the user's selected country.
- **Global News** — international coverage from supported countries.
- **Explore Countries** — switch to another country and browse its available coverage.
- **For You** — a feed organized around selected interests and topics.
- **Dedicated sections** — Education, Government Jobs, Competitive Exams and Current Affairs.

Users will be able to choose their preferred language and follow topics such as technology, AI, business, economy, markets, politics, science, sports, education, environment and more.

## 📰 More than headlines

The planned platform aims to support multiple forms of journalism and information:

| Format | What users can explore |
| --- | --- |
| News articles | Publisher-authored reports with original links |
| Breaking news | Important developing stories |
| Live updates | Chronological updates when a source provides them |
| Explainers | Background, context and clear explanations |
| Analysis & opinion | Clearly attributed expert or editorial viewpoints |
| Interviews | Conversations and Q&As |
| Video & audio | Reports and listening experiences where licensed or available |
| Data stories | Charts, statistics, maps and infographics |
| Fact checks | Evidence and methodology behind checked claims |
| Photo stories | Images with captions and publisher attribution |

Availability will depend on the content providers, licensing and technical access.

## 🗓️ Daily updates & News History (Archive)

News is not limited to the latest headlines. The product requirement includes a browsable archive so readers can return to yesterday's coverage or explore older reporting.

Planned archive experience:

- **Daily refresh:** ingest new items on a recurring schedule and show each item's source publication time and the platform's last refresh time.
- **Browse by date:** open today, yesterday, the past 7 days, a chosen date, or an older month/year.
- **Filter the archive:** narrow results by country, publisher and category.
- **Search older coverage:** find past stories with efficient, paginated results.
- **Preserve publisher reports:** when multiple publishers cover one event, keep every available publisher item individually accessible. Related reports may be grouped together for discovery, but grouping must never silently remove or replace an article.
- **Keep source context:** retain the original publisher, canonical link, timestamps and correction/update details where available.

Archive storage will respect each provider's license and retention rules. We will store only the content and metadata we are permitted to retain; otherwise, the archive will keep permitted metadata and link readers to the publisher. Historical coverage depends on source availability and licensing, so worldwide or unlimited historical access is not promised.

This is a **planned feature**, not a live archive yet.

## 🧠 AI, used responsibly

AI is intended to make news easier to understand — not to replace journalism or decide the truth by itself.

- **Personalization:** organize available stories around country and topic preferences.
- **Summarization:** create concise, source-grounded summaries.
- **Translation:** make supported coverage easier to read in a preferred language.
- **Explainability:** clarify background, terminology and context.
- **Topic organization:** classify stories by country, category and subject.
- **Coverage comparison:** help users compare reporting from different publishers.
- **Reading assistance:** support accessible reading and text-to-speech experiences.

AI-generated content will be identified as such. Important claims should link back to evidence and original reporting.

## 🛡️ Trust, transparency & privacy

Trust is a core product requirement.

1. Show the publisher, original article link and publication time whenever available.
2. Keep individual publisher reports accessible, including when they cover the same event.
3. Distinguish developing, corroborated and disputed information; do not imply certainty without evidence.
4. Never label a story verified only because an AI model produced that label.
5. Display corrections and updates when source information is available.
6. Respect publisher licensing, attribution, rate limits and copyright.
7. Protect accounts and user data with secure authentication, authorization and server-side secret management.

No news service can promise that every report is always correct or that every story worldwide will be available. We will communicate coverage and verification limits honestly.

## 🧭 Planned user journey

1. Create an account and sign in securely.
2. Choose a country and preferred language.
3. Select interests and topics.
4. Explore **My Country**, **Global News**, **For You** or another country.
5. Open an article, read its summary or explore related coverage.
6. Save useful stories and adjust preferences.

## 🧰 Technology direction

The initial project direction is:

- **Web application:** Next.js, React and TypeScript
- **Styling:** Tailwind CSS
- **News data:** authorized news APIs, publisher feeds and RSS sources where permitted
- **AI:** server-side integration with an LLM provider
- **Authentication & database:** provider to be finalized after security, capability and pricing review
- **Deployment:** production hosting selected after build, security and load testing

The architecture will be designed to support caching, rate limits, background processing and horizontal scaling as usage grows. Capacity for large traffic volumes must be demonstrated through load tests; it is not assumed or guaranteed by the design alone.

## 🚧 Current development status

**Status: Early public MVP — active development**

The repository currently includes these implemented foundations:

- Public news desk and daily-edition pages.
- GDELT Project article-metadata provider for English and Hindi editions, with source links and attribution.
- Server-side caching, client-side last-successful-headline cache and periodic refresh attempts.
- Supabase email/Google authentication, onboarding, profile, interests, language and country preferences.
- Supabase row-level security for profiles, publisher/article metadata and user-owned saved-article records.
- Protected server-side ingestion endpoint and a daily Vercel Cron schedule for metadata archiving.

**Important operating limits:** GDELT can rate-limit requests; cached headlines may remain visible while updates are delayed. The daily archive depends on the scheduled ingestion succeeding. The latest deployment and code checks do not prove every live provider request or Cron execution has succeeded.

The following are **not yet implemented as complete user-facing features**:

- AI-generated StoryLens explanations, evidence comparison and fact-check workflows.
- BriefCast studio-quality generated audio and two-host briefings (the browser can only provide basic device-dependent speech playback if separately implemented).
- Student Hub learning dashboard, current-affairs quiz and progress tracking.
- ExamPrep catalogue, verified official PYQs, mock tests and analytics.
- Push notifications, complete saved-article and reading-history screens, publisher follows and production search.
- Full translation and live news coverage in every language/country shown in preference settings.

A feature will not be described as complete until its user flow, backend integration and production behavior have been tested. No zero-bug, unlimited-traffic or universal-coverage guarantee is implied.

## 💻 Run locally

### Requirements

- Node.js 20.9 or newer
- npm

### Setup

```bash
git clone https://github.com/amanjha-x07/global-news-ai.git
cd global-news-ai
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

> If setup commands or requirements change, this section will be updated alongside the project configuration.

## 🔐 Environment variables & secrets

- Never commit API keys, passwords, OTPs, private tokens or production credentials.
- Keep provider secrets in server-side environment variables and deployment secret settings.
- Maintain an `.env.example` containing variable names and safe placeholders only.
- Validate environment configuration before starting production services.

## 🗺️ Roadmap

- [x] Create the initial repository and application scaffold
- [ ] Refine the responsive product experience
- [ ] Implement and test secure authentication
- [ ] Design user preferences and database access policies
- [ ] Integrate authorized news sources
- [ ] Build country, global and interest-based feeds
- [ ] Implement scheduled news refresh and a searchable date-based archive
- [ ] Add source-grounded AI summaries and translation
- [ ] Add search, saved stories and accessibility features
- [ ] Run functional, security and load tests
- [ ] Deploy and verify the production application

## 🤝 Contributing

This project is being developed collaboratively. Before proposing a change, discuss the scope with the team, keep changes focused and test them before marking them complete.

## ⚖️ Responsible content

Global News AI is an information-discovery and understanding platform. Original reporting belongs to its respective publishers. We aim to provide appropriate attribution, links and summaries in accordance with source permissions and applicable terms.

---

<p align="center">
  <strong>Global News AI</strong><br />
  <em>Understand the world, one story at a time.</em>
</p>
