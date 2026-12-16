import type { NewsLanguage, WorldBriefArticle } from "./types";

const FEEDS: Record<NewsLanguage, string> = {
  en: "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=1",
  hi: "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=1",
};

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .trim();
}

function tagValue(xml: string, tag: string): string {
  const match = new RegExp("<(?:[\\w.-]+:)?" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?" + tag + "\\s*>", "i").exec(xml);
  return match ? decodeXml(match[1]).replace(/<[^>]+>/g, "").trim() : "";
}

function safeUrl(value: string): string | null {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/** Government of India's Press Information Bureau feed; only official releases. */
export async function getPibHeadlines(language: NewsLanguage): Promise<WorldBriefArticle[]> {
  const response = await fetch(FEEDS[language], {
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error("PIB_FEED_UPSTREAM_ERROR");
  const xml = await response.text();
  if (!/<(?:rss|feed)(?:\\s|>)/i.test(xml)) throw new Error("PIB_FEED_INVALID_RESPONSE");

  const items = xml.match(/<item(?:\\s[^>]*)?>[\\s\\S]*?<\\/item>/gi) ?? [];
  const articles = items.map((item): WorldBriefArticle | null => {
    const title = tagValue(item, "title");
    const url = safeUrl(tagValue(item, "link"));
    if (!title || !url) return null;
    const dateText = tagValue(item, "pubDate");
    const date = dateText ? new Date(dateText) : null;
    return {
      id: url,
      title,
      url,
      imageUrl: null,
      publishedAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
      languageCode: language,
      publisherName: "Press Information Bureau · Government of India",
      publisherUrl: "https://www.pib.gov.in/",
      publisherCountryCode: "IN",
      category: "Government & Policy",
    };
  }).filter((article): article is WorldBriefArticle => article !== null);

  return articles.sort((a, b) =>
    (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
  ).slice(0, 40);
}
