import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getGlobalHeadlines, getGlobalHeadlinesForRange, getGoogleNewsHeadlines, enrichMissingArticleImages } from "@/lib/news/provider";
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


function isExamPrepRelevantArticle(article: WorldBriefArticle): boolean {
  const title = article.title.toLowerCase();
  const category = (article.category || "").toLowerCase();
  const text = [title, category, article.sourceExcerpt || ""].join(" ").toLowerCase();
  if (/annual festival|school celebrates|quote of the day|campus fest|faculty explains|student builds startup|startup founder profile/i.test(title)) return false;
  const highValue = /parliament|government|ministry|cabinet|supreme court|high court|bill\\b|act\\b|policy|scheme|budget|rbi|reserve bank|sebi|election commission|isro|drdo|united nations|g20|brics|summit|treaty|bilateral|foreign affairs|international relations|inflation|gdp|repo rate|fiscal|monetary|trade deal|fta|climate|environment|biodiversity|conservation|renewable|space mission|research breakthrough|scientific study|public health|epidemic|vaccine|defence|military exercise|missile|award|index|ranking|census|report released|survey finds|exam notification|admission|scholarship|fellowship|entrance test|syllabus|result declared|education policy|ugc|nta|upsc|ssc|नीति|योजना|संसद|मंत्रालय|आरबीआई|बजट|इसरो|शोध|परीक्षा|छात्रवृत्ति/i.test(text);
  const relevantCategory = /government|policy|econom|business|science|technology|environment|world|international|education|health|defence|sports|current affairs/i.test(category);
  return highValue || (relevantCategory && /announces?|approves?|launches?|releases?|reports?|issues?|signs?|passes?|introduces?|records?|rises?|falls?|wins?|hosts?|meets?|जारी|शुरू|घोषणा|मंजूरी/i.test(title));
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
    // Fetch a broad country-wide GDELT batch, then classify reports into desks locally.
    // Category-constrained upstream queries were excluding valid same-day reports
    // whenever publishers used different wording or metadata labels.
    // Fetch live and archived editions concurrently so a slow upstream provider
    // does not delay the database fallback unnecessarily.
    const isCurrentEdition = Boolean(range && Date.now() >= Date.parse(range.start) && Date.now() < Date.parse(range.end));
    const requestedSection = request.nextUrl.searchParams.get("category") || request.nextUrl.searchParams.get("section") || "";
    const sectionSlug = requestedSection.toLowerCase().replace(/&/g, "and").replace(/\s+/g, " ").trim();
    const providerCategory = sectionSlug === "student hub" ? "student" : sectionSlug === "examprep" || sectionSlug === "fact check" || sectionSlug === "storylens" || sectionSlug === "live updates" ? "" : sectionSlug === "business and economy" ? "business" : sectionSlug === "technology and ai" ? "technology" : sectionSlug === "science and research" ? "science" : sectionSlug === "world news" ? "world" : sectionSlug === "city and local news" ? "local" : sectionSlug === "my country" ? "country" : sectionSlug;
    const isCityLocalDesk = providerCategory === "local" && Boolean(cityName);
    const archivePromise = isCityLocalDesk
      ? Promise.resolve([] as WorldBriefArticle[])
      : getArchivedHeadlines(
          supabaseUrl, publishableKey, language, archiveRange.start, archiveRange.end, token,
        ).catch(() => [] as WorldBriefArticle[]);

    const livePromise = (isCityLocalDesk
      ? Promise.resolve([] as WorldBriefArticle[])
      : range && !isCurrentEdition
        ? getGlobalHeadlinesForRange("en", range.start, range.end, countryCode, "")
        : getGlobalHeadlines("en", countryCode, "")
    ).then(
      (articles) => ({ articles, error: null as unknown }),
      (error: unknown) => ({ articles: [] as WorldBriefArticle[], error }),
    );

    // Global desks need a separate worldwide GDELT query. The country-source
    // batch above is intentionally retained for My Country and local editions.
    const globalDeskSections = new Set([
      "world", "world news", "business", "business and economy",
      "technology", "technology and ai", "science", "science and research",
      "sports", "education", "entertainment",
    ]);
    const isGlobalDesk = globalDeskSections.has(sectionSlug);
    const globalDeskPromise = isGlobalDesk
      ? range && !isCurrentEdition
        ? getGlobalHeadlinesForRange("en", range.start, range.end, undefined, providerCategory)
            .catch(() => [] as WorldBriefArticle[])
        : getGlobalHeadlines("en", undefined, providerCategory)
            .catch(() => [] as WorldBriefArticle[])
      : Promise.resolve([] as WorldBriefArticle[]);

    const newsLanguage = language === "hi" ? "hi" : "en";
    const pibPromise = !isCityLocalDesk && countryCode === "IN" && (!range || isCurrentEdition)
      ? getPibHeadlines(newsLanguage).catch(() => [] as WorldBriefArticle[])
      : Promise.resolve([] as WorldBriefArticle[]);
    // Google News RSS is an independent fallback for signed-in country editions.
    // This prevents a GDELT outage from blanking the authenticated front page.
    const googlePromise = !range || isCurrentEdition
      ? getGoogleNewsHeadlines(countryCode, newsLanguage, providerCategory, providerCategory === "local" ? cityName : undefined).catch(() => [] as WorldBriefArticle[])
      : Promise.resolve([] as WorldBriefArticle[]);

    const [liveResult, archivedArticles, pibArticles, googleArticles, globalDeskArticles] = await Promise.all([
      livePromise, archivePromise, pibPromise, googlePromise, globalDeskPromise,
    ]);
    const liveArticles = liveResult.articles;
    if (liveResult.error && archivedArticles.length === 0 && pibArticles.length === 0 &&
        googleArticles.length === 0 && globalDeskArticles.length === 0) throw liveResult.error;
    const liveByUrl = new Map(liveArticles.map((article) => [article.url, article]));
    const merged = new Map<string, WorldBriefArticle>();
    for (const article of [...archivedArticles, ...pibArticles, ...googleArticles, ...globalDeskArticles, ...liveArticles]) {
      const live = liveByUrl.get(article.url);
      merged.set(article.url, {
        ...article,
        imageUrl: article.imageUrl || live?.imageUrl || null,
        publishedAt: article.publishedAt || live?.publishedAt || null,
        category: article.category || live?.category || "Top Stories",
      });
    }
    // Start with the merged articles, then apply section relevance and the
    // selected-interest allow-list to every signed-in news surface.
    let articles = Array.from(merged.values());

    // Keep each country desk country-relevant. A foreign publisher may still
    // report on the selected country, so retain those reports when the headline
    // or excerpt explicitly identifies that country. Known unrelated foreign
    // publisher stories are excluded instead of leaking into the desk.
    const countryTerms: Record<string, RegExp> = {
      BD: /\bBangladesh(?:i)?\b|\bDhaka\b|\bChattogram\b|\bChittagong\b|\bCox'?s Bazar\b|\bSylhet\b|\bKhulna\b|\bRajshahi\b|\bRohingya\b/i,
      IN: /\bIndia(?:n)?\b|\bNew Delhi\b|\bMumbai\b|\bBengaluru\b|\bChennai\b|\bKolkata\b/i,
      PK: /\bPakistan(?:i)?\b|\bIslamabad\b|\bKarachi\b|\bLahore\b/i,
      NP: /\bNepal(?:i)?\b|\bKathmandu\b/i,
      LK: /\bSri Lanka\b|\bColombo\b/i,
      CA: /\bCanada(?:ian)?\b|\bOttawa\b|\bToronto\b/i,
      US: /\bUnited States\b|\bAmerican\b|\bWashington\b|\bNew York\b/i,
      GB: /\bUnited Kingdom\b|\bBritain\b|\bBritish\b|\bLondon\b/i,
      AU: /\bAustralia(?:n)?\b|\bCanberra\b|\bSydney\b/i,
    };
    articles = articles.filter(article => {
      const source = (article.publisherName + " " + article.url).toLowerCase();
      const isIndianOfficialSource = countryCode !== "IN" && article.publisherCountryCode === "IN" &&
        /(pib\.gov\.in|newsonair\.gov\.in|prasarbharati\.gov\.in|press information bureau|news on air)/i.test(source);
      if (isIndianOfficialSource) return false;
      if (article.publisherCountryCode && article.publisherCountryCode !== countryCode && !isGlobalDesk) {
        const countryText = [article.title, article.sourceExcerpt || ""].join(" ");
        return countryTerms[countryCode]?.test(countryText) ?? true;
      }
      return true;
    });

    // Use a rolling 48-hour freshness window for live desks. A strict midnight
    // boundary made early-morning editions look empty even when useful reports
    // were published the previous evening. Explicit archive editions stay exact.
    if (!range) {
      const newestAllowed = Date.now() + 5 * 60 * 1000;
      const oldestAllowed = Date.now() - 48 * 60 * 60 * 1000;
      articles = articles.filter(article => {
        if (!article.publishedAt) return false;
        const published = Date.parse(article.publishedAt);
        return Number.isFinite(published) && published >= oldestAllowed && published <= newestAllowed;
      });
    }

    if (sectionSlug === "student hub") {
      articles = articles.filter(isStudentRelevantArticle);
    } else if (sectionSlug === "examprep") {
      articles = articles.filter(isExamPrepRelevantArticle);
    } else if (sectionSlug === "storylens") {
      const matched = personalizeStories(articles, interests);
      const counts = new Map<string, number>();
      const diverse: WorldBriefArticle[] = [];
      for (const article of matched) {
        const category = (article.category || "Other").trim().toLowerCase();
        const count = counts.get(category) || 0;
        if (count >= 6) continue;
        counts.set(category, count + 1);
        diverse.push(article);
        if (diverse.length >= 60) break;
      }
      articles = diverse;
    } else if (requestedSection && sectionSlug !== "fact check" && sectionSlug !== "for you") {
      articles = personalizeStoriesForSection(articles, interests, requestedSection);
    }

    // Apply interests after each special section's own relevance filter too.
    // Explicitly marked Breaking News is retained by personalizeStories regardless
    // of interests, so no special section can bypass the user's preferences.
    if (sectionSlug === "student hub" || sectionSlug === "examprep" || sectionSlug === "fact check") {
      articles = personalizeStories(articles, interests);
    } else if (sectionSlug === "for you") {
      articles = personalizeStories(articles, interests);
    }
    // Keep the existing personalized article selection, but display the selected
    // stories newest-first by their original publication date. Articles without a
    // valid publication date remain at the bottom.
    articles.sort((a, b) => {
      const aTime = a.publishedAt ? Date.parse(a.publishedAt) : Number.NEGATIVE_INFINITY;
      const bTime = b.publishedAt ? Date.parse(b.publishedAt) : Number.NEGATIVE_INFINITY;
      const safeA = Number.isFinite(aTime) ? aTime : Number.NEGATIVE_INFINITY;
      const safeB = Number.isFinite(bTime) ? bTime : Number.NEGATIVE_INFINITY;
      return safeB - safeA;
    });

    const offsetValue = Number(request.nextUrl.searchParams.get("offset") ?? "0");
    const limitValue = Number(request.nextUrl.searchParams.get("limit") ?? "50");
    const offset = Number.isInteger(offsetValue) && offsetValue >= 0 ? Math.min(offsetValue, 500) : 0;
    const limit = Number.isInteger(limitValue) && limitValue >= 1 ? Math.min(limitValue, 50) : 50;
    const totalAvailable = articles.length;
    articles = articles.slice(offset, offset + limit);
    const hasMore = offset + articles.length < totalAvailable;
    if (language !== "en") {
      const { translateNewsTitles } = await import("@/lib/news/translate");
      articles = await translateNewsTitles(articles, language);
    }
    // Recover publisher lead images for the first page instead of leaving image-less cards.
    articles = await enrichMissingArticleImages(articles, 30);
    const enrichedArticles = await addAiNewsBriefs(articles, language);
    return NextResponse.json({ articles: enrichedArticles, hasMore, nextOffset: offset + enrichedArticles.length, interests, personalized: true, language, countryCode, cityName: providerCategory === "local" ? cityName || null : null, edition: "country", aiBriefs: Boolean(process.env.GEMINI_API_KEY), providers: { gdelt: liveArticles.length > 0, googleNews: googleArticles.length > 0, pib: pibArticles.length > 0, archive: archivedArticles.length > 0 }, archiveDate: request.nextUrl.searchParams.get("date"), fetchedAt: new Date().toISOString() },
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
