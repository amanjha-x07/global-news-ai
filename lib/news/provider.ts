import { unstable_cache } from "next/cache";

export type WorldBriefArticle = {
  id: string; title: string; url: string; imageUrl: string | null;
  publishedAt: string | null; languageCode: "en" | "hi";
  publisherName: string; publisherUrl: string | null;
  publisherCountryCode: string | null; category: string | null;
};

type NewsApiArticle = {
  uri?: string; title?: string; url?: string; image?: string | null;
  dateTimePub?: string | null; lang?: string;
  source?: { title?: string; uri?: string; location?: { country?: { code2?: string } } };
  categories?: Array<{ label?: string }>;
};
type NewsApiResponse = { articles?: { results?: NewsApiArticle[] }; error?: string };

const languageMap: Record<string, "eng" | "hin"> = { en: "eng", hi: "hin" };

function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function providerLanguageCode(language: string): "eng" | "hin" | null {
  return languageMap[language] ?? null;
}

/**
 * Shared server-side cache: all signed-in readers of the same language reuse
 * one provider response for five minutes. This prevents a provider request per
 * page view and keeps provider credentials off the client. The cache is backed
 * by Next.js/Vercel Data Cache, not a per-instance in-memory variable.
 */
const getCachedGlobalHeadlines = unstable_cache(
  async (language: "en" | "hi"): Promise<WorldBriefArticle[]> => {
    const apiKey = process.env.NEWSAPI_AI_KEY;
    if (!apiKey) throw new Error("NEWS_PROVIDER_NOT_CONFIGURED");

    const response = await fetch("https://eventregistry.org/api/v1/article/getArticles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "getArticles",
        lang: [providerLanguageCode(language)],
        articlesPage: 1,
        articlesCount: 30,
        articlesSortBy: "date",
        articlesSortByAsc: false,
        articlesArticleBodyLen: 0,
        includeArticleImage: true,
        includeArticleCategories: true,
        includeArticleLocation: true,
        resultType: "articles",
        forceMaxDataTimeWindow: 7,
        apiKey,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      if (response.status === 429) throw new Error("NEWS_PROVIDER_RATE_LIMIT");
      throw new Error("NEWS_PROVIDER_UPSTREAM_ERROR");
    }

    const payload = (await response.json()) as NewsApiResponse;
    if (payload.error) throw new Error("NEWS_PROVIDER_UPSTREAM_ERROR");

    return (payload.articles?.results ?? [])
      .filter(item => typeof item.title === "string" && safeHttpUrl(item.url))
      .map(item => ({
        id: item.uri || item.url!,
        title: item.title!.trim(),
        url: safeHttpUrl(item.url)!,
        imageUrl: safeHttpUrl(item.image),
        publishedAt: item.dateTimePub || null,
        languageCode: language,
        publisherName: item.source?.title || "Original publisher",
        publisherUrl: safeHttpUrl(
          item.source?.uri?.startsWith("http")
            ? item.source.uri
            : item.source?.uri
              ? "https://" + item.source.uri
              : null,
        ),
        publisherCountryCode: item.source?.location?.country?.code2 || null,
        category: item.categories?.[0]?.label || null,
      }));
  },
  ["worldbrief-global-headlines-v1"],
  { revalidate: 300 },
);

export function getGlobalHeadlines(language: "en" | "hi"): Promise<WorldBriefArticle[]> {
  return getCachedGlobalHeadlines(language);
}
