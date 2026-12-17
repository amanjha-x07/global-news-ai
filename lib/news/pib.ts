import type { NewsLanguage, WorldBriefArticle } from "./types";

// Official PIB RSS directory: English uses Regid=1; Hindi uses Regid=3.
// This is a limited government-press-release fallback, not global coverage.
const FEEDS: Record<NewsLanguage, string> = {
  en: "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=48",
  hi: "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=3&reg=48",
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

function linkValue(xml: string): string {
  const atomLink = /<(?:[\w.-]+:)?link\b([^>]*)\/?\s*>/i.exec(xml);
  if (atomLink) {
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(atomLink[1])?.[1];
    if (href) return decodeXml(href);
  }
  return tagValue(xml, "link");
}

function safeUrl(value: string): string | null {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export async function getPibHeadlines(language: NewsLanguage): Promise<WorldBriefArticle[]> {
  const response = await fetch(FEEDS[language], {
    headers: {
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
      "User-Agent": "WorldBrief/1.0",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error("PIB_FEED_UPSTREAM_ERROR");
  const xml = await response.text();
  if (!/<(?:[\w.-]+:)?(?:rss|feed)\b/i.test(xml)) throw new Error("PIB_FEED_INVALID_RESPONSE");

  // Support both RSS 2.0 <item> and Atom <entry> feed formats.
  const items = [
    ...(xml.match(/<(?:[\w.-]+:)?item\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?item\s*>/gi) ?? []),
    ...(xml.match(/<(?:[\w.-]+:)?entry\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?entry\s*>/gi) ?? []),
  ];

  if (items.length === 0) throw new Error("PIB_FEED_NO_ITEMS");

  const articles = items.map((item): WorldBriefArticle | null => {
    const title = tagValue(item, "title");
    const url = safeUrl(linkValue(item));
    if (!title || !url) return null;
    const dateText = tagValue(item, "pubDate") || tagValue(item, "published") || tagValue(item, "updated") || tagValue(item, "date");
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
