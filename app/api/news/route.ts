import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getGlobalHeadlines, getGlobalHeadlinesForRange, getGoogleNewsHeadlines } from "@/lib/news/provider";
import { addAiNewsBriefs } from "@/lib/news/ai-editor";
import { getArchivedHeadlines } from "@/lib/news/archive";
import { getPibHeadlines } from "@/lib/news/pib";
import type { WorldBriefArticle } from "@/lib/news/types";
import { personalizeStories, personalizeStoriesForSection } from "@/lib/personalization/engine";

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



function isStudentRelevantArticle(article: WorldBriefArticle): boolean {
  const text = [article.title, article.category || "", article.sourceExcerpt || ""].join(" ").toLowerCase();
  return /student|students|pupil|school|college|university|campus|education|educational|scholarship|fellowship|student grant|stipend|student loan|tuition|hostel|admission|entrance exam|board exam|competitive exam|exam result|exam date|exam schedule|syllabus|academic|faculty|teacher|internship|apprenticeship|placement|campus recruitment|job fair|graduate job|career opportunity|youth employment|skill development|vocational training|online learning|edtech|digital learning|research|laboratory|scientist|innovation|hackathon|olympiad|study abroad|international student|education policy|education budget|विद्यार्थी|छात्र|स्कूल|विद्यालय|कॉलेज|विश्वविद्यालय|शिक्षा|छात्रवृत्ति|प्रवेश|परीक्षा|इंटर्नशिप|रोजगार|अनुसंधान/i.test(text);
}

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !supabaseUrl || !publishableKey) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid. Please sign in again." }, { status: 401 });
  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("country_code,city_name,preferred_language,interests").eq("id", user.id).maybeSingle();
  if (profileError || !profile) return NextResponse.json({ error: "Your language preference could not be loaded." }, { status: 400 });
  const language = typeof profile.preferred_language === "string" ? profile.preferred_language : "en";
  const interests = Array.isArray(profile.interests)
    ? profile.interests.filter((value: unknown): value is string => typeof value === "string" && value.trim().length > 0).slice(0, 80)
    : [];
  const countryCode = typeof profile.country_code === "string" ? profile.country_code.toUpperCase() : "";
  const cityName = typeof profile.city_name === "string" ? profile.city_name.trim() : "";
  if (!/^[A-Z]{2}$/.test(countryCode)) return NextResponse.json({ error: "Choose a valid country in Language & Region." }, { status: 422 });
  if (!/^[a-z]{2,3}(-[A-Z]{2})?$/.test(language)) return NextResponse.json({ error: "Choose a supported reading language in Language & Region." }, { status: 422 });
  try {
    const range = getRequestedDateRange(request);
    // Reuse the environment values validated before authentication.
    // Read the stored daily archive for the selected date. The archive contains
    // provider-approved metadata only; live historical results are merged below.
    // Always include stored metadata: the selected day for archive editions,
    // or the most recent 24 hours for the live front page.
    const archiveRange = range ?? {
      start: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      end: new Date().toISOString(),
    };
    // Fetch live and archived editions concurrently so a slow upstream provider
    // does not delay the database fallback unnecessarily.
    const isCurrentEdition = Boolean(range && Date.now() >= Date.parse(range.start) && Date.now() < Date.parse(range.end));
    const requestedSection = request.nextUrl.searchParams.get("category") || request.nextUrl.searchParams.get("section") || "";
    const sectionSlug = requestedSection.toLowerCase().replace(/&/g, "and").replace(/\s+/g, " ").trim();
    const providerCategory = sectionSlug === "student hub" ? "student" : sectionSlug === "storylens" ? "" : sectionSlug === "business and economy" ? "business" : sectionSlug === "technology and ai" ? "technology" : sectionSlug === "science and research" ? "science" : sectionSlug === "city and local news" ? "local" : sectionSlug === "my country" ? "country" : sectionSlug;
    const isCityLocalDesk = providerCategory === "local" && Boolean(cityName);
    const archivePromise = isCityLocalDesk
      ? Promise.resolve([] as WorldBriefArticle[])
      : getArchivedHeadlines(
          supabaseUrl, publishableKey, language, archiveRange.start, archiveRange.end, token,
        ).catch(() => [] as WorldBriefArticle[]);

    const livePromise = (isCityLocalDesk
      ? Promise.resolve([] as WorldBriefArticle[])
      : range && !isCurrentEdition
        ? getGlobalHeadlinesForRange("en", range.start, range.end, countryCode, providerCategory)
        : getGlobalHeadlines("en", countryCode, providerCategory)
    ).then(
      (articles) => ({ articles, error: null as unknown }),
      (error: unknown) => ({ articles: [] as WorldBriefArticle[], error }),
    );

    const newsLanguage = language === "hi" ? "hi" : "en";
    const pibPromise = !isCityLocalDesk && countryCode === "IN" && (!range || isCurrentEdition)
      ? getPibHeadlines(newsLanguage).catch(() => [] as WorldBriefArticle[])
      : Promise.resolve([] as WorldBriefArticle[]);
    // Google News RSS is an independent fallback for signed-in country editions.
    // This prevents a GDELT outage from blanking the authenticated front page.
    const googlePromise = !range || isCurrentEdition
      ? getGoogleNewsHeadlines(countryCode, newsLanguage, providerCategory, providerCategory === "local" ? cityName : undefined).catch(() => [] as WorldBriefArticle[])
      : Promise.resolve([] as WorldBriefArticle[]);

    const [liveResult, archivedArticles, pibArticles, googleArticles] = await Promise.all([livePromise, archivePromise, pibPromise, googlePromise]);
    const liveArticles = liveResult.articles;
    if (liveResult.error && archivedArticles.length === 0 && pibArticles.length === 0 && googleArticles.length === 0) throw liveResult.error;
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
    let articles = Array.from(merged.values()).sort((a, b) =>
      (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
    );
    // The saved interests are the content allow-list for every signed-in news desk.
    // Apply section relevance first, then saved interests within that section.
    // A narrowly defined public-interest override keeps major urgent updates visible.

    // BriefCast is a true For You edition: only stories matching saved interests
    // are selected when interests exist. Other desks keep their section ranking.
    articles = sectionSlug === "student hub"
      ? articles.filter(isStudentRelevantArticle)
      : sectionSlug === "for you"
      ? personalizeStories(articles, interests)
      : sectionSlug === "storylens"
        ? (() => { const matched = personalizeStories(articles, interests); const counts = new Map<string, number>(); const diverse: WorldBriefArticle[] = []; for (const article of matched) { const category = (article.category || "Other").trim().toLowerCase(); const count = counts.get(category) || 0; if (count >= 6) continue; counts.set(category, count + 1); diverse.push(article); if (diverse.length >= 60) break; } return diverse; })()
        : requestedSection
          ? personalizeStoriesForSection(articles, interests, requestedSection)
          : personalizeStoriesForSection(articles, interests, "");
    // Translate only the first two screens worth of personalised headlines.
    // Keep the first screen fast: 30 cards are enough for the feature workspace,
    // and bound translation/AI enrichment to three concurrent batches.
    articles = articles.slice(0, 30);
    if (language !== "en") {
      const { translateNewsTitles } = await import("@/lib/news/translate");
      articles = await translateNewsTitles(articles, language);
    }
    const enrichedArticles = await addAiNewsBriefs(articles, language === "hi" ? "hi" : "en");
    return NextResponse.json({ articles: enrichedArticles, interests, personalized: true, language, countryCode, cityName: providerCategory === "local" ? cityName || null : null, edition: "country", aiBriefs: Boolean(process.env.GEMINI_API_KEY), providers: { gdelt: liveArticles.length > 0, googleNews: googleArticles.length > 0, pib: pibArticles.length > 0, archive: archivedArticles.length > 0 }, archiveDate: request.nextUrl.searchParams.get("date"), fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "NEWS_PROVIDER_UPSTREAM_ERROR";
    if (code === "INVALID_DATE") return NextResponse.json({ error: "Choose a valid edition date." }, { status: 400 });
    if (code === "DATE_OUT_OF_RANGE") return NextResponse.json({ error: "The searchable news archive currently covers the most recent 90 days." }, { status: 422 });
    if (code === "NEWS_TRANSLATION_NOT_CONFIGURED") return NextResponse.json({ error: "Headline translation is not configured. Add GEMINI_API_KEY in Vercel and redeploy." }, { status: 503 });
    if (code === "NEWS_TRANSLATION_FAILED" || code === "NEWS_TRANSLATION_INVALID_RESPONSE") return NextResponse.json({ error: "Headlines could not be translated into your selected language. Please retry shortly." }, { status: 502 });
    if (code === "NEWS_PROVIDER_NOT_CONFIGURED") return NextResponse.json({ error: "The live news provider is not connected yet." }, { status: 503 });
    if (code === "NEWS_PROVIDER_RATE_LIMIT") return NextResponse.json({ error: "The news provider rate limit has been reached. Please try again later." }, { status: 429 });
    return NextResponse.json({ error: "Live news is temporarily unavailable." }, { status: 502 });
  }
}
