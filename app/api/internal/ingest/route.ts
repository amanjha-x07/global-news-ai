import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getGlobalHeadlines } from "@/lib/news/provider";
import type { NewsLanguage } from "@/lib/news/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROVIDER_ID = "event_registry";

function isAuthorized(request: NextRequest): boolean {
  const header = request.headers.get("authorization") || "";
  const ingestionSecret = process.env.WORLDBRIEF_INGESTION_SECRET;
  const cronSecret = process.env.CRON_SECRET;
  return Boolean(
    (ingestionSecret && header === `Bearer ${ingestionSecret}`) ||
    (cronSecret && header === `Bearer ${cronSecret}`)
  );
}

function validDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Protected scheduled ingestion endpoint.
 * Permanent writes are permitted only for publisher rows whose rights have
 * been reviewed and explicitly allow permanent metadata storage.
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
    const languages: NewsLanguage[] = ["en", "hi"];
    for (const language of languages) {
      const articles = await getGlobalHeadlines(language);
      counts.fetched_count += articles.length;

      for (const article of articles) {
        try {
          const publisherUrl = article.publisherUrl;
          if (!publisherUrl) {
            counts.skipped_count++;
            continue;
          }

          // A publisher record must exist and have explicit, reviewed rights.
          const { data: publishers, error: publisherError } = await admin
            .from("publishers")
            .select("id, storage_permission, rights_reviewed_at")
            .eq("website_url", publisherUrl)
            .limit(2);

          if (publisherError || !publishers || publishers.length !== 1) {
            counts.skipped_count++;
            continue;
          }

          const publisher = publishers[0];
          if (
            publisher.storage_permission !== "permanent_metadata" ||
            !publisher.rights_reviewed_at
          ) {
            counts.skipped_count++;
            continue;
          }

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
            image_url: null,
            country_code: article.publisherCountryCode,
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
    }

    const status = counts.error_count === 0 ? "succeeded" :
      counts.inserted_count + counts.updated_count > 0 ? "partial" : "failed";
    await admin.from("news_ingestion_runs").update({
      ...counts,
      status,
      finished_at: new Date().toISOString(),
      error_summary: counts.error_count ? "Some article records could not be processed; see server logs." : null,
    }).eq("id", run.id);

    return NextResponse.json({ runId: run.id, status, ...counts });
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
