import type { NewsLanguage, WorldBriefArticle } from "./types";

type Feed = { url: string; category: string };

const FEEDS: Feed[] = [
  { url: "https://indianexpress.com/section/india/feed/", category: "India" },
  { url: "https://indianexpress.com/section/world/feed/", category: "World" },
  { url: "https://indianexpress.com/section/business/feed/", category: "Business" },
  { url: "https://indianexpress.com/section/technology/feed/", category: "Technology" },
  { url: "https://indianexpress.com/section/technology/science/feed/", category: "Science" },
  { url: "https://indianexpress.com/section/sports/feed/", category: "Sports" },
  { url: "https://indianexpress.com/section/education/feed/", category: "Education" },
  { url: "https://indianexpress.com/section/entertainment/feed/", category: "Entertainment" },
];

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function tagValue(block: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`<(?:[\\w.-]+:)?${escaped}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escaped}\\s*>`, "i").exec(block);
  return match ? decodeXml(match[1]) : "";
}

function validUrl(value: string): string | null {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch { return null; }
}

function imageFrom(block: string): string | null {
  const candidates = [
    /<(?:enclosure|media:content)\b[^>]*\burl=["']([^"']+)["']/i.exec(block)?.[1],
    /<img\b[^>]*\bsrc=["']([^"']+)["']/i.exec(block)?.[1],
  ];
  for (const candidate of candidates) {
    if (candidate) {
      const url = validUrl(candidate);
      if (url) return url;
    }
  }
  return null;
}

function parseFeed(xml: string, feed: Feed): WorldBriefArticle[] {
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].flatMap((match) => {
    const block = match[1];
    const title = tagValue(block, "title");
    const rawLink = tagValue(block, "link") || /<link\b[^>]*href=["']([^"']+)["']/i.exec(block)?.[1] || "";
    const url = validUrl(rawLink);
    if (!title || !url) return [];
    const rawDate = tagValue(block, "pubDate") || tagValue(block, "published") || tagValue(block, "date");
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const publishedAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null;
    return [{
      id: url, title, url, imageUrl: imageFrom(block), publishedAt,
      languageCode: "en" as NewsLanguage,
      publisherName: "The Indian Express",
      publisherUrl: "https://indianexpress.com/",
      publisherCountryCode: "IN",
      category: feed.category,
    }];
  });
}

const getCachedPublisherHeadlines = unstableCache(async (): Promise<WorldBriefArticle[]> => {
  const results = await Promise.all(FEEDS.map(async (feed) => {
    try {
      const response = await fetch(feed.url, {
        headers: { Accept: "application/rss+xml, application/xml, text/xml;q=0.9", "User-Agent": "WorldBrief/1.0 (news headlines)" },
        signal: AbortSignal.timeout(6500),
        next: { revalidate: 900 },
      });
      if (!response.ok) return [];
      const xml = await response.text();
      return parseFeed(xml, feed);
    } catch {
      return [];
    }
  }));
  const unique = new Map<string, WorldBriefArticle>();
  for (const article of results.flat()) if (!unique.has(article.url)) unique.set(article.url, article);
  return [...unique.values()].sort((a, b) =>
    (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
  );
}, ["worldbrief-indian-express-rss-v1"], { revalidate: 900 });

export async function getPublisherHeadlines(language: NewsLanguage): Promise<WorldBriefArticle[]> {
  if (language !== "en") return [];
  return getCachedPublisherHeadlines();
}
