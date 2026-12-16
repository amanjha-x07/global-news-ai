import { NextRequest, NextResponse } from "next/server";
import { getGlobalHeadlines, getGlobalHeadlinesForRange } from "@/lib/news/provider";
import { getArchivedHeadlines } from "@/lib/news/archive";
import type { WorldBriefArticle } from "@/lib/news/types";
import type { NewsLanguage } from "@/lib/news/types";

export const dynamic = "force-dynamic";

function getRequestedDateRange(request: NextRequest): { start: string; end: string } | null {
  const date = request.nextUrl.searchParams.get("date");
  if (!date) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("INVALID_DATE");
  const [year, month, day] = date.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new Error("INVALID_DATE");
  }
  const offset = Number(request.nextUrl.searchParams.get("tzOffset") ?? "0");
  if (!Number.isInteger(offset) || offset < -720 || offset > 840) throw new Error("INVALID_DATE");
  const start = new Date(Date.UTC(year, month - 1, day) - offset * 60_000);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  if (start.getTime() > Date.now() || start.getTime() < Date.now() - 90 * 24 * 60 * 60 * 1000) {
    throw new Error("DATE_OUT_OF_RANGE");
  }
  return { start: start.toISOString(), end: end.toISOString() };
}



export async function GET(request: NextRequest) {
  const requestedLanguage = request.nextUrl.searchParams.get("language");
  const language: NewsLanguage = requestedLanguage === "hi" ? "hi" : "en";
  try {
    const range = getRequestedDateRange(request);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const archiveStart = range?.start ?? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const archiveEnd = range?.end ?? new Date().toISOString();

    // Fetch live and archived editions concurrently so a slow upstream provider
    // does not delay the database fallback unnecessarily.
    const livePromise = (range
      ? getGlobalHeadlinesForRange(language, range.start, range.end)
      : getGlobalHeadlines(language)
    ).then(
      (articles) => ({ articles, error: null as unknown }),
      (error: unknown) => ({ articles: [] as WorldBriefArticle[], error }),
    );

    const archivePromise = supabaseUrl && publishableKey
      ? getArchivedHeadlines(supabaseUrl, publishableKey, language, archiveStart, archiveEnd)
          .then((articles) => ({ articles, status: articles.length ? "ok" : "empty" }))
          .catch(() => ({ articles: [] as WorldBriefArticle[], status: "read_failed" }))
      : Promise.resolve({ articles: [] as WorldBriefArticle[], status: "not_configured" });

    const [liveResult, archiveResult] = await Promise.all([livePromise, archivePromise]);
    const liveArticles = liveResult.articles;
    const archivedArticles = archiveResult.articles;
    if (liveResult.error && archivedArticles.length === 0) {
      const liveCode = liveResult.error instanceof Error ? liveResult.error.message : "UNKNOWN_PROVIDER_ERROR";
      console.error("[WorldBrief public news] Both live news and archive fallback unavailable", {
        language,
        liveCode,
        archiveStatus: archiveResult.status,
      });
      return NextResponse.json(
        {
          error: "Public headlines are temporarily unavailable.",
          diagnostic: { liveProvider: liveCode, archive: archiveResult.status },
        },
        { status: liveCode === "NEWS_PROVIDER_RATE_LIMIT" ? 429 : 502, headers: { "Cache-Control": "no-store" } },
      );
    }
    const liveByUrl = new Map(liveArticles.map((article) => [article.url, article]));
    const merged = new Map<string, WorldBriefArticle>();
    for (const article of [...archivedArticles, ...liveArticles]) {
      const live = liveByUrl.get(article.url);
      merged.set(article.url, {
        ...article,
        imageUrl: article.imageUrl || live?.imageUrl || null,
        category: article.category || live?.category || "Top Stories",
      });
    }
    const articles = Array.from(merged.values()).sort((a, b) =>
      (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
    );
    return NextResponse.json(
      { articles, language, edition: "global", publicPreview: true, archiveDate: request.nextUrl.searchParams.get("date"), fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=900" } },
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : "NEWS_PROVIDER_UPSTREAM_ERROR";
    if (code === "INVALID_DATE") return NextResponse.json({ error: "Choose a valid edition date." }, { status: 400 });
    if (code === "DATE_OUT_OF_RANGE") return NextResponse.json({ error: "The searchable news archive currently covers the most recent 90 days." }, { status: 422 });
    const status = code === "NEWS_PROVIDER_RATE_LIMIT" ? 429 : 502;
    return NextResponse.json(
      { error: status === 429 ? "The news provider is temporarily rate-limited. Please try again shortly." : "Public headlines are temporarily unavailable." },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
