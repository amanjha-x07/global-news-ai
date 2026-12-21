import { NextRequest, NextResponse } from "next/server";
import { getGlobalHeadlines, getGlobalHeadlinesForRange, getGoogleNewsHeadlines } from "@/lib/news/provider";
import { addAiNewsBriefs } from "@/lib/news/ai-editor";
import { getArchivedHeadlines } from "@/lib/news/archive";
import { getPibHeadlines } from "@/lib/news/pib";
import type { WorldBriefArticle } from "@/lib/news/types";
import type { NewsLanguage } from "@/lib/news/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
  const requestedCountry = (request.nextUrl.searchParams.get("country") || "IN").trim().toUpperCase();
  const countryCode = /^[A-Z]{2}$/.test(requestedCountry) ? requestedCountry : undefined;
  if (requestedCountry && !countryCode) {
    return NextResponse.json({ error: "Choose a valid two-letter country code." }, { status: 400 });
  }
  const requestedCategory = (request.nextUrl.searchParams.get("category") || "").trim().toLowerCase();
  const allowedCategories = new Set(["india", "world", "business", "technology", "science", "sports", "education", "entertainment", "health", "local"]);
  const category = allowedCategories.has(requestedCategory) ? requestedCategory : undefined;
  try {
    const range = getRequestedDateRange(request);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const archiveStart = range?.start ?? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const archiveEnd = range?.end ?? new Date().toISOString();

    // Fetch live and archived editions concurrently so a slow upstream provider
    // does not delay the database fallback unnecessarily.
    const isCurrentEdition = Boolean(range && Date.now() >= Date.parse(range.start) && Date.now() < Date.parse(range.end));
    const livePromise = (range && !isCurrentEdition
      ? getGlobalHeadlinesForRange(language, range.start, range.end, countryCode, category)
      : getGlobalHeadlines(language, countryCode, category)
    ).then(
      (articles) => ({ articles, error: null as unknown }),
      (error: unknown) => ({ articles: [] as WorldBriefArticle[], error }),
    );

    // Country-specific live desks must never mix in an unscoped global archive.
    const archivePromise = !countryCode && supabaseUrl && publishableKey
      ? getArchivedHeadlines(supabaseUrl, publishableKey, language, archiveStart, archiveEnd)
          .then((articles) => ({ articles, status: articles.length ? "ok" : "empty" }))
          .catch(() => ({ articles: [] as WorldBriefArticle[], status: "read_failed" }))
      : Promise.resolve({ articles: [] as WorldBriefArticle[], status: countryCode ? "country_live_only" : "not_configured" });

    // PIB is an official Government of India source with an explicit reuse policy.
    // Use it only as a live fallback; it is not a substitute for global publisher coverage.
    const pibPromise = countryCode === "IN" && (!range || isCurrentEdition)
      ? getPibHeadlines(language).then(
          (articles) => ({ articles, error: null as unknown }),
          (error: unknown) => ({ articles: [] as WorldBriefArticle[], error }),
        )
      : Promise.resolve({ articles: [] as WorldBriefArticle[], error: null as unknown });
    // A second independent discovery path prevents a single GDELT outage or sparse
    // local-source index from leaving smaller country desks empty.
    const googlePromise = countryCode
      ? getGoogleNewsHeadlines(countryCode, language, category).then(
          (articles) => ({ articles, error: null as unknown }),
          (error: unknown) => ({ articles: [] as WorldBriefArticle[], error }),
        )
      : Promise.resolve({ articles: [] as WorldBriefArticle[], error: null as unknown });

    const [liveResult, archiveResult, pibResult, googleResult] = await Promise.all([livePromise, archivePromise, pibPromise, googlePromise]);
    const liveArticles = liveResult.articles;
    const archivedArticles = archiveResult.articles;
    const pibArticles = pibResult.articles;
    const googleArticles = googleResult.articles;
    if (liveArticles.length === 0 && archivedArticles.length === 0 && pibArticles.length === 0 && googleArticles.length === 0) {
      console.warn("[WorldBrief public news] No indexed reports returned for country", {
        countryCode, language,
        gdelt: liveResult.error instanceof Error ? liveResult.error.message : "no_articles",
        googleNews: googleResult.error instanceof Error ? googleResult.error.message : "no_articles",
      });
      return NextResponse.json(
        { articles: [], language, countryCode: countryCode || null, edition: "country", publicPreview: true, aiBriefs: Boolean(process.env.GEMINI_API_KEY), providers: { gdelt: false, googleNews: false, pib: false, archive: false }, fetchedAt: new Date().toISOString(), message: "No matching indexed reports were returned. Try another language or refresh shortly." },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const liveByUrl = new Map(liveArticles.map((article) => [article.url, article]));
    const merged = new Map<string, WorldBriefArticle>();
    for (const article of [...archivedArticles, ...pibArticles, ...googleArticles, ...liveArticles]) {
      const live = liveByUrl.get(article.url);
      merged.set(article.url, {
        ...article,
        imageUrl: article.imageUrl || live?.imageUrl || null,
        publishedAt: article.publishedAt || live?.publishedAt || null,
        category: article.category || live?.category || "Top Stories",
      });
    }
    // Live Updates is a recent-news desk: exclude reports older than the last 24 hours
    // and timestamps implausibly ahead of the current server time.
    const now = Date.now();
    // Use a rolling 24-hour window. A calendar-day boundary incorrectly hid
    // valid reports published yesterday evening in many time zones.
    const freshnessCutoff = now - 24 * 60 * 60 * 1000;
    const freshMerged = Array.from(merged.values()).filter((article) => {
      if (!article.publishedAt) return false;
      const published = Date.parse(article.publishedAt);
      return Number.isFinite(published) && published >= freshnessCutoff && published <= now + 5 * 60 * 1000;
    });
    const articles = freshMerged.sort((a, b) =>
      (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
    );
    const offsetValue = Number(request.nextUrl.searchParams.get("offset") ?? "0");
    const limitValue = Number(request.nextUrl.searchParams.get("limit") ?? "30");
    const offset = Number.isInteger(offsetValue) && offsetValue >= 0 ? Math.min(offsetValue, 500) : 0;
    const limit = Number.isInteger(limitValue) && limitValue >= 1 ? Math.min(limitValue, 30) : 30;
    const totalAvailable = articles.length;
    const pageArticles = articles.slice(offset, offset + limit);
    const hasMore = offset + pageArticles.length < totalAvailable;
    const aiArticles = await addAiNewsBriefs(pageArticles, language);
    return NextResponse.json(
      { articles: aiArticles, hasMore, nextOffset: offset + aiArticles.length, language, countryCode: countryCode || null, edition: countryCode ? "country" : "global", publicPreview: true, aiBriefs: Boolean(process.env.GEMINI_API_KEY), providers: { gdelt: liveArticles.length > 0, googleNews: googleArticles.length > 0, pib: pibArticles.length > 0, archive: archivedArticles.length > 0 }, archiveDate: request.nextUrl.searchParams.get("date"), fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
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
