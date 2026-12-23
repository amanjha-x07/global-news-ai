# 🌍 WorldBrief

### The world is moving. Stay informed.

**WorldBrief** is a personalised news and learning platform built to help people discover news that matters to them — based on their country, language and interests.

Instead of making readers search through unrelated headlines, WorldBrief brings country-aware and topic-based news experiences together in one place, with links back to original publishers.

> **Project:** WorldBrief  
> **Tagline:** The world is moving. Stay informed.  
> **Stage:** Hackathon demo / active development  
> **Live demo:** https://global-news-ai-tau.vercel.app/  
> **Repository:** https://github.com/amanjha-x07/global-news-ai

---

## 🎯 The problem

People consume news from many websites and apps. Finding relevant updates across countries, topics and languages can take time. Students and busy readers may also struggle to follow current affairs consistently.

WorldBrief aims to make this easier through a single, personalised news experience.

## 💡 Our solution

Users can set their preferred **country, language and interests**. WorldBrief then organises available news into relevant sections so readers can explore local, national and international developments from one platform.

### What makes WorldBrief different?

- **Personalised discovery:** organise available stories around selected interests.
- **Country-aware experience:** choose a country edition and explore its available coverage.
- **Multilingual direction:** support English and Hindi news experiences, with broader language coverage under development.
- **News plus learning:** bring news discovery together with explainers, audio and quiz-based learning ideas.
- **Publisher visibility:** keep original article links and publisher attribution available wherever provided.

WorldBrief complements original journalism; it does not replace publishers or claim that every story is independently verified.

---

## 📰 Key sections and experiences

| Section / experience | Purpose |
| --- | --- |
| **Top Stories** | A starting point for important available headlines |
| **My Country** | News related to the selected country |
| **World** | International news and developments |
| **Business & Economy** | Markets, companies and economic updates |
| **Technology & AI** | Technology, software and artificial-intelligence news |
| **Science** | Research, space and scientific developments |
| **Sports** | Sports and tournament coverage |
| **Education** | Education, students and academic updates |
| **Entertainment** | Film, culture and entertainment coverage |
| **For You** | A feed organised around selected interests |
| **Newspaper Edition / Archive** | Date-based news browsing where source data is available |

The exact stories and sections available depend on source coverage, country, language, provider availability and the current deployment.

## ✨ Product direction

WorldBrief is being developed towards a broader news-and-learning experience. These are planned or evolving experiences, not a claim that every item is fully production-ready:

- **BriefCast:** short audio-style news briefings.
- **Daily Quiz:** current-affairs practice and exam-oriented question papers.
- **StoryLens:** background and context to help readers understand a story.
- **Evidence Desk:** inspect sources and supporting information.
- **Multiple Perspectives:** compare how different publishers cover a topic.
- **Timeline & Corrections:** follow how a story develops and changes.
- **Campus Brief / Student Hub:** student-focused news and learning experiences.
- **Fact Check:** structured claim review with source context.

Features will be marked complete only after their user flows and live behaviour have been tested.

---

## 🧠 Responsible use of AI

AI can help make information easier to understand, but it should not replace original reporting or independent judgement.

WorldBrief's AI direction includes:

- Concise, source-grounded news briefs.
- Language assistance and translation for supported editions.
- Topic classification and personalised discovery.
- Context and explainers for complex stories.
- Current-affairs quiz generation and learning support.

AI-generated material should be clearly identified. Readers should be able to open the original publisher report and review its context. An AI-generated summary or label is not, by itself, proof that a claim is true.

---

## 🛠️ Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Next.js, TypeScript |
| Styling | Tailwind CSS |
| Authentication | Supabase Auth |
| Database | Supabase / PostgreSQL |
| News discovery | GDELT, Google News RSS and selected public publisher/government feeds |
| AI integration | Gemini API for supported AI workflows |
| Deployment | Vercel |
| Source control | Git and GitHub |

Provider availability, rate limits, licensing and network access can affect the news returned by the application. API keys and private credentials are kept in environment variables and must never be committed to the repository.

## 🔄 How the platform works

1. A reader opens WorldBrief and signs in where a protected experience requires it.
2. The reader selects a country, preferred language and interests.
3. The application requests available stories from its configured news sources.
4. The backend normalises and organises the returned article metadata.
5. The feed displays relevant sections, publication details and original publisher links where available.
6. Supported AI workflows can add reading or learning assistance.

News freshness depends on upstream providers and successful refreshes. If a provider is delayed, rate-limited or unavailable, the feed may temporarily show fewer or older stories. WorldBrief does not promise real-time worldwide coverage.

---

## 🚧 Current development status

**WorldBrief is an active hackathon-stage project.** The live demo and repository may change as features are tested and improved.

### Implemented foundations

- Next.js / React / TypeScript web application.
- Supabase authentication and user preference foundations.
- Country, language and interest-aware news feed structure.
- News discovery integrations using configured feeds and providers, including GDELT and Google News RSS.
- News sections and article cards with publisher/source links when available.
- Vercel deployment and GitHub-based source control.
- Image handling with publisher-image extraction and category fallback assets.

### In progress / subject to live testing

- Consistent freshness across all news sections and countries.
- Wider publisher coverage and more reliable article imagery.
- Complete newspaper/archive experience.
- AI-assisted briefings and learning workflows.
- Quiz, audio and other advanced student-focused experiences.
- Broader language and country coverage.

A feature's presence in the interface does not necessarily mean its full backend workflow is complete. The live deployment should be tested before relying on any feature.

## 🧪 Demo limitations

- News availability varies by country, language, category and provider.
- Some publishers restrict automated access to article pages or images.
- Upstream feeds can be delayed, incomplete or rate-limited.
- AI-generated outputs may contain mistakes and should be checked against original sources.
- The current demo is not a guarantee of uninterrupted service, complete global coverage or production-scale capacity.

---

## 💻 Run locally

### Requirements

- Node.js 20.9 or newer
- npm
- Supabase project credentials and any provider keys required by the features you want to run

### Setup

```bash
git clone https://github.com/amanjha-x07/global-news-ai.git
cd global-news-ai
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

Create a local `.env.local` file and add the environment variables required by the application. Use the project's deployment configuration or a safe example file to identify variable names. Never paste real secrets into README, screenshots, issues or source control.

---

## 🗺️ Roadmap

- [x] Build the WorldBrief web application foundation
- [x] Add Supabase authentication foundations
- [x] Create country, language and interest preference flows
- [x] Integrate news discovery providers
- [x] Deploy a public demo on Vercel
- [ ] Improve freshness, provider resilience and coverage monitoring
- [ ] Expand and test multilingual news support
- [ ] Complete audio briefing and current-affairs quiz workflows
- [ ] Strengthen StoryLens, Evidence Desk and fact-check experiences
- [ ] Improve archive, search, saved stories and reading history
- [ ] Conduct broader functional, security and performance testing

## 🤝 Team and contributions

WorldBrief is being developed as a collaborative project. Contributions should be focused, reviewed and tested before being described as complete. Add team-member names and roles here when the team has confirmed the final credits.

## ⚖️ Content, attribution and privacy

Original news reporting, photographs and other publisher materials belong to their respective owners. WorldBrief aims to preserve source attribution and link readers to original reports. Content use is subject to the relevant provider terms, permissions and licensing.

User authentication and preference data are handled through the configured Supabase services. Never commit secrets, access tokens or private user data to this repository.

---

<p align="center">
  <strong>WorldBrief</strong><br />
  <em>The world is moving. Stay informed.</em>
</p>
