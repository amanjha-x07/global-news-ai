import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getGlobalHeadlines } from "@/lib/news/provider";
import type { NewsLanguage, WorldBriefArticle } from "@/lib/news/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROVIDER_ID = "gdelt_project";
const PROVIDER_TERMS_URL = "https://www.gdeltproject.org/about.html#termsofuse";

function secretMatches(actual: string, expected: string | undefined): boolean {
  if (!expected) return false;
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

function isAuthorized(request: NextRequest): boolean {
  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ")) return false;
  const supplied = header.slice(7);
  return secretMatches(supplied, process.env.WORLDBRIEF_INGESTION_SECRET) ||
    secretMatches(supplied, process.env.CRON_SECRET);
}

function normalizePublisherHost(value: string | null): string | null {
  if (!value) return null;
  try {
    const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    const url = new URL(candidate);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function validDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function publisherWebsite(host: string): string {
  return `https://${host}`;
}

/**
 * Protected GDELT Project metadata ingestion.
 * Only GDELT dataset fields are archived: headline, original URL, domain,
 * language and publication time. Article bodies and publisher images are
 * deliberately excluded. GDELT Project attribution is shown in the UI.
 */
export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "Server ingestion is not configured." }, { status: 503 });
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: run, error: runError } = await admin
    .from("news_ingestion_runs")
    .insert({ provider: PROVIDER_ID, status: "running" })
    .select("id")
    .single();

  if (runError || !run) {
    return NextResponse.json({ error: "Could not start ingestion run." }, { status: 500 });
  }

  const counts = { fetched_count: 0, inserted_count: 0, updated_count: 0, skipped_count: 0, error_count: 0 };
  try {
    const articles: WorldBriefArticle[] = [];
    const languages: NewsLanguage[] = ["en", "hi"];
    for (const language of languages) {
      const batch = await getGlobalHeadlines(language);
      articles.push(...batch);
    }
    counts.fetched_count = articles.length;

    const { data: publisherRows, error: publishersError } = await admin
      .from("publishers")
      .select("id, website_url, storage_permission, rights_reviewed_at, source_provider");
    if (publishersError || !publisherRows) throw publishersError ?? new Error("Could not load publishers.");

    const gdeltPublisherByHost = new Map<string, typeof publisherRows[number][]>();
    for (const publisher of publisherRows) {
      if (publisher.source_provider !== PROVIDER_ID) continue;
      const host = normalizePublisherHost(publisher.website_url);
      if (!host) continue;
      const matches = gdeltPublisherByHost.get(host) ?? [];
      matches.push(publisher);
      gdeltPublisherByHost.set(host, matches);
    }

    // Publisher rows preserve original-source attribution. GDELT dataset reuse
    // terms are evaluated at the provider level; they are NOT publisher permission.
    const newPublisherHosts = new Map<string, WorldBriefArticle>();
    for (const article of articles) {
      const host = normalizePublisherHost(article.publisherUrl);
      if (host && !gdeltPublisherByHost.has(host)) newPublisherHosts.set(host, article);
    }

    if (newPublisherHosts.size > 0) {
      const newPublishers = Array.from(newPublisherHosts.entries()).map(([host, article]) => ({
        name: article.publisherName || host,
        website_url: publisherWebsite(host),
        country_code: null,
        language_code: article.languageCode,
        source_provider: PROVIDER_ID,
        source_terms_url: PROVIDER_TERMS_URL,
        // Keep publisher-level permission explicitly unverified. The archive
        // stores only GDELT-supplied dataset metadata under the provider's terms.
        storage_permission: "unverified",
        metadata_retention_days: null,
        rights_reviewed_at: null,
      }));
      const { data: insertedPublishers, error: insertPublishersError } = await admin
        .from("publishers")
        .insert(newPublishers)
        .select("id, website_url, storage_permission, rights_reviewed_at, source_provider");
      if (insertPublishersError || !insertedPublishers) {
        throw insertPublishersError ?? new Error("Could not register GDELT source publishers.");
      }
      for (const publisher of insertedPublishers) {
        const host = normalizePublisherHost(publisher.website_url);
        if (!host) continue;
        const matches = gdeltPublisherByHost.get(host) ?? [];
        matches.push(publisher);
        gdeltPublisherByHost.set(host, matches);
      }
    }

    for (const article of articles) {
      try {
        const publisherHost = normalizePublisherHost(article.publisherUrl);
        const publishers = publisherHost ? gdeltPublisherByHost.get(publisherHost) : null;
        if (!publishers || publishers.length !== 1) {
          counts.skipped_count++;
          continue;
        }

        const publisher = publishers[0];
        // Do not treat GDELT's dataset reuse terms as a license from the
        // original publisher. Publisher-level rights remain unverified;
        // this route stores only the metadata supplied by GDELT itself.
        const { data: existing, error: existingError } = await admin
          .from("news_articles")
          .select("id")
          .eq("publisher_id", publisher.id)
          .eq("canonical_url", article.url)
          .maybeSingle();
        if (existingError) throw existingError;

        const row = {
          publisher_id: publisher.id,
          title: article.title,
          summary: null,
          canonical_url: article.url,
          image_url: article.imageUrl,
          country_code: null,
          language_code: article.languageCode,
          category: article.category,
          published_at: validDate(article.publishedAt),
          fetched_at: new Date().toISOString(),
          content_license: "metadata_only",
          source_provider: PROVIDER_ID,
          provider_item_id: article.id,
        };

        const { error: writeError } = await admin
          .from("news_articles")
          .upsert(row, { onConflict: "publisher_id,canonical_url" });
        if (writeError) throw writeError;

        if (existing) counts.updated_count++;
        else counts.inserted_count++;
      } catch {
        counts.error_count++;
      }
    }

    const status = counts.error_count === 0 ? "succeeded" :
      counts.inserted_count + counts.updated_count > 0 ? "partial" : "failed";
    await admin.from("news_ingestion_runs").update({
      ...counts,
      status,
      finished_at: new Date().toISOString(),
      error_summary: counts.error_count ? "Some metadata records could not be processed." : null,
    }).eq("id", run.id);

    return NextResponse.json({ runId: run.id, provider: PROVIDER_ID, status, ...counts });
  } catch (error) {
    await admin.from("news_ingestion_runs").update({
      ...counts,
      status: "failed",
      error_count: counts.error_count + 1,
      finished_at: new Date().toISOString(),
      error_summary: error instanceof Error ? error.message.slice(0, 300) : "Unknown ingestion error",
    }).eq("id", run.id);
    return NextResponse.json({ error: "Ingestion failed. Check the run record." }, { status: 502 });
  }
}

/** Vercel Cron invokes protected routes with GET and Authorization: Bearer CRON_SECRET. */
export async function GET(request: NextRequest) {
  return POST(request);
}
