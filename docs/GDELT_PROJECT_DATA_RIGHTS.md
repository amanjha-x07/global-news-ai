# GDELT Project metadata ingestion

WorldBrief uses the public GDELT Project DOC 2.0 API for its current metadata feed. The official GDELT Project terms state that GDELT datasets may be used and redistributed for academic, commercial, or governmental purposes without a fee, provided that use includes a citation and link to the GDELT Project.

Official references:
- Terms of use: https://www.gdeltproject.org/about.html#termsofuse
- DOC 2.0 API overview: https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/

## What WorldBrief stores

Only metadata returned by the GDELT Project feed:
- headline/title supplied by the GDELT dataset
- original publisher URL
- publisher domain/name
- source language
- publication timestamp
- WorldBrief fetch timestamp and provider identifier

WorldBrief does not fetch or store full article bodies, publisher images, paywalled text, or copied article excerpts in this pipeline. Readers are linked to the original publisher.

## Rights boundary

The GDELT Project's dataset reuse terms are the basis for archiving the metadata records supplied by GDELT. They do not transfer ownership of original reporting, photographs, video, or other publisher material. Those remain subject to the relevant publisher's rights and terms. Public availability of a URL is not permission to reproduce the page.

The `publishers.source_terms_url` field identifies the GDELT dataset terms used for this metadata pipeline; it must not be represented as a separate license granted by each publisher. Any future full-text, excerpt, image, audio, or video feature needs a separate rights review and appropriate license before storage or display.

## Attribution

News pages identify the GDELT Project as the source of headline metadata and link to https://www.gdeltproject.org/. Original publisher names and links are retained alongside each record.

## Operational notes

- Provider: `gdelt_project`
- API: `https://api.gdeltproject.org/api/v2/doc/doc`
- No API key is used by this adapter.
- Provider response caching: five minutes.
- Scheduled ingestion: once daily on Vercel Hobby; higher-frequency schedules require a plan and deployment setup that supports them.
- Ingestion requires `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` in Vercel Environment Variables. Both are server-only secrets.
- A successful GitHub CI run or Vercel deployment does not prove that ingestion has run. Check `news_ingestion_runs` after the first authorized cron execution.
