import { unstable_cache } from "next/cache";
import type { WorldBriefArticle, NewsLanguage } from "./types";

export type { WorldBriefArticle } from "./types";

type GdeltArticle = {
  url?: string;
  title?: string;
  socialimage?: string;
  seendate?: string;
  domain?: string;
  language?: string;
  sourcecountry?: string;
};
type GdeltResponse = { articles?: GdeltArticle[] };

const GDELT_DOC_API = "https://api.gdeltproject.org/api/v2/doc/doc";
const SEARCH_TERMS = '(India OR world OR economy OR business OR politics OR technology OR science OR sports OR climate OR education OR health OR startup)';

// GDELT asks API consumers to leave at least five seconds between requests.
// Serialize requests inside a warm server instance and retry one 429 response.
let gdeltRequestQueue: Promise<void> = Promise.resolve();
let lastGdeltRequestAt = 0;

async function fetchGdelt(url: string): Promise<Response> {
  const request = gdeltRequestQueue.then(async () => {
    const waitMs = Math.max(0, 5200 - (Date.now() - lastGdeltRequestAt));
    if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
    const options: RequestInit = {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    };
    lastGdeltRequestAt = Date.now();
    let response = await fetch(url, options);
    if (response.status === 429) {
      await response.text().catch(() => "");
      await new Promise((resolve) => setTimeout(resolve, 5500));
      lastGdeltRequestAt = Date.now();
      response = await fetch(url, options);
    }
    return response;
  });
  gdeltRequestQueue = request.then(() => undefined, () => undefined);
  return request;
}


function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function toGdeltDateTime(value: string): string {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "");
}

function parseGdeltDate(value: string | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/.exec(value);
  if (match) {
    const [, year, month, day, hour, minute, second] = match;
    return new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute, +second)).toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function classifyArticleCategory(title: string, url: string): string {
  const text = `${title} ${url}`.toLowerCase();
  const rules: Array<[string, RegExp]> = [
    ["Business", /market|stock|sensex|nifty|shares|earnings|company|business|economy|trade|inflation|bank|rupee|budget/],
    ["Technology", /technology|tech|artificial intelligence|\bai\b|software|cyber|semiconductor|smartphone|internet|digital/],
    ["Sports", /cricket|football|tennis|hockey|olympic|sports|match|tournament|player|team/],
    ["Science", /science|research|scientist|space| nasa|isro|discovery|study|experiment/],
    ["Education", /education|school|college|university|exam|student|scholarship|admission/],
    ["Health", /health|medical|hospital|doctor|disease|medicine|who|wellness/],
    ["Environment", /climate|environment|weather|pollution|forest|wildlife|earthquake|flood/],
    ["Entertainment", /film|movie|actor|actress|music|celebrity|television|OTT/],
    ["Politics", /election|parliament|minister|government|prime minister|president|political|policy|court|supreme court/],
    ["World", /international|global|world|foreign|united states|china|pakistan|ukraine|russia/],
    ["India", /india|indian|new delhi|mumbai|bengaluru|chennai|kolkata/],
  ];
  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? "Top Stories";
}

function matchesLanguage(value: string | undefined, language: NewsLanguage): boolean {
  const normalized = (value || "").trim().toLowerCase();
  if (language === "hi") return normalized === "hindi" || normalized === "hin" || normalized === "hi";
  return normalized === "english" || normalized === "eng" || normalized === "en";
}

/**
 * GDELT Project DOC 2.0 provides public article metadata. WorldBrief stores
 * only fields supplied by that dataset (headline, source domain, date and URL);
 * it never fetches or stores article bodies or publisher images.
 */
const getCachedGlobalHeadlines = unstable_cache(
  async (language: NewsLanguage, startDateTime?: string, endDateTime?: string): Promise<WorldBriefArticle[]> => {
    const params = new URLSearchParams({
      // GDELT searches English-translated coverage; sourcelang restricts results to the original publication language.
      query: `${SEARCH_TERMS} sourcelang:${language === "hi" ? "hindi" : "english"}`,
      mode: "artlist",
      format: "json",
      maxrecords: "75",
      sort: "datedesc",
    });
    if (startDateTime && endDateTime) {
      params.set("startdatetime", toGdeltDateTime(startDateTime));
      params.set("enddatetime", toGdeltDateTime(endDateTime));
    } else {
      params.set("timespan", "1d");
    }
    const response = await fetchGdelt(`${GDELT_DOC_API}?${params.toString()}`);

    if (!response.ok) {
      if (response.status === 429) throw new Error("NEWS_PROVIDER_RATE_LIMIT");
      throw new Error("NEWS_PROVIDER_UPSTREAM_ERROR");
    }

    // Some upstream errors arrive as HTTP 200 with plain text instead of JSON.
    const responseText = await response.text();
    let payload: GdeltResponse;
    try {
      payload = JSON.parse(responseText) as GdeltResponse;
    } catch {
      throw new Error("NEWS_PROVIDER_INVALID_RESPONSE");
    }
    return (payload.articles ?? [])
      .filter((item) =>
        typeof item.title === "string" &&
        safeHttpUrl(item.url) !== null &&
        matchesLanguage(item.language, language)
      )
      .map((item) => {
        const url = safeHttpUrl(item.url)!;
        let host = item.domain?.trim().toLowerCase() || "";
        if (!host) {
          try { host = new URL(url).hostname.toLowerCase(); } catch { host = ""; }
        }
        host = host.replace(/^www\./, "");
        return {
          id: url,
          title: item.title!.trim(),
          url,
          imageUrl: safeHttpUrl(item.socialimage),
          publishedAt: parseGdeltDate(item.seendate),
          languageCode: language,
          publisherName: host || "Original publisher",
          publisherUrl: host ? `https://${host}` : null,
          publisherCountryCode: null,
          category: classifyArticleCategory(item.title!, url),
        };
      })
      .filter((item) => item.title.length > 0 && item.publisherUrl !== null);
  },
  ["worldbrief-gdelt-project-headlines-v1"],
  { revalidate: 300 },
);

export function getGlobalHeadlines(language: NewsLanguage): Promise<WorldBriefArticle[]> {
  return getCachedGlobalHeadlines(language);
}

export function getGlobalHeadlinesForRange(
  language: NewsLanguage,
  startDateTime: string,
  endDateTime: string,
): Promise<WorldBriefArticle[]> {
  return getCachedGlobalHeadlines(language, startDateTime, endDateTime);
}

