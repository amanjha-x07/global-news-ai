import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const publishers = {
  "the-hindu": { name: "The Hindu", domain: "thehindu.com" },
  "times-of-india": { name: "The Times of India", domain: "timesofindia.indiatimes.com" },
  "indian-express": { name: "The Indian Express", domain: "indianexpress.com" },
  "hindustan-times": { name: "Hindustan Times", domain: "hindustantimes.com" },
  "economic-times": { name: "The Economic Times", domain: "economictimes.indiatimes.com" },
  "dainik-bhaskar": { name: "Dainik Bhaskar", domain: "bhaskar.com" },
  "dainik-jagran": { name: "Dainik Jagran", domain: "jagran.com" },
} as const;

type PublisherId = keyof typeof publishers;
type GdeltArticle = { url?: string; title?: string; socialimage?: string; seendate?: string; domain?: string; language?: string };
type GdeltResponse = { articles?: GdeltArticle[] };

async function fetchGdeltArticles(query: string, maxrecords = "80", timespan = "7d"): Promise<GdeltArticle[]> {
  const params = new URLSearchParams({ query, mode: "artlist", format: "json", maxrecords, sort: "datedesc", timespan });
  const response = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?${params.toString()}`, {
    headers: { Accept: "application/json", "User-Agent": "WorldBrief/1.0 (news discovery)" },
    cache: "force-cache",
    next: { revalidate: 90 },
    signal: AbortSignal.timeout(9000),
  });
  if (response.status === 429) throw new Error("RATE_LIMIT");
  if (!response.ok) throw new Error(`GDELT_HTTP_${response.status}`);
  let payload: GdeltResponse;
  try { payload = JSON.parse(await response.text()) as GdeltResponse; }
  catch { throw new Error("GDELT_INVALID_RESPONSE"); }
  return payload.articles || [];
}

async function fetchInBatches<T, R>(items: T[], _batchSize: number, worker: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  return Promise.allSettled(items.map(worker));
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch { return null; }
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .trim();
}

function xmlTag(block: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(new RegExp(`<(?:[\\w.-]+:)?${escaped}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escaped}\\s*>`, "i"));
  return match ? decodeXml(match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")) : "";
}

async function getTheHinduRss() {
  const response = await fetch("https://www.thehindu.com/feeder/default.rss", {
    headers: { Accept: "application/rss+xml, application/xml, text/xml", "User-Agent": "WorldBrief/1.0 (+https://global-news-ai-tau.vercel.app)" },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`The Hindu RSS returned HTTP ${response.status}`);
  const xml = await response.text();
  const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  const articles = items.flatMap((item, index) => {
    const title = xmlTag(item, "title");
    const url = safeUrl(xmlTag(item, "link"));
    if (!title || !url || new URL(url).hostname !== "www.thehindu.com" && !new URL(url).hostname.endsWith(".thehindu.com")) return [];
    const date = xmlTag(item, "pubDate");
    const imageMatch = item.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*\burl=["']([^"']+)["']/i);
    return [{
      id: url,
      title,
      url,
      imageUrl: safeUrl(imageMatch ? decodeXml(imageMatch[1]) : null),
      publishedAt: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : null,
      publisherName: publishers["the-hindu"].name,
      publisherUrl: "https://www.thehindu.com/",
      category: "Top Stories",
    }];
  });
  return articles;
}

async function getTheHinduGdeltFallback() {
  const params = new URLSearchParams({
    query: "domain:thehindu.com",
    mode: "artlist",
    format: "json",
    maxrecords: "75",
    sort: "datedesc",
    timespan: "3d",
  });
  const response = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?${params.toString()}`, {
    headers: { Accept: "application/json", "User-Agent": "WorldBrief/1.0 (news discovery)" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GDELT returned HTTP ${response.status}`);
  const payload = JSON.parse(await response.text()) as GdeltResponse;
  return (payload.articles || []).flatMap(item => {
    const url = safeUrl(item.url);
    const host = url ? new URL(url).hostname.toLowerCase() : "";
    if (!url || !item.title?.trim() || !(host === "thehindu.com" || host.endsWith(".thehindu.com"))) return [];
    if (item.language && !/^english$/i.test(item.language)) return [];
    return [{
      id: url, title: item.title.trim(), url, imageUrl: safeUrl(item.socialimage),
      publishedAt: item.seendate || null, publisherName: publishers["the-hindu"].name,
      publisherUrl: "https://www.thehindu.com/", category: "Top Stories",
    }];
  });
}

const publisherFeeds: Partial<Record<PublisherId, string>> = {
  "times-of-india": "https://timesofindia.indiatimes.com/rssfeedstopstories.cms",
  "indian-express": "https://indianexpress.com/section/india/feed/",
  "hindustan-times": "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml",
  "economic-times": "https://economictimes.indiatimes.com/rssfeedstopstories.cms",
  "dainik-bhaskar": "https://www.bhaskar.com/rss-v1--category-1061.xml",
  "dainik-jagran": "https://www.jagran.com/rss/news.xml",
};

async function getPublisherRss(id: PublisherId) {
  const feedUrl = id === "the-hindu"
    ? "https://www.thehindu.com/feeder/default.rss"
    : publisherFeeds[id];
  if (!feedUrl) return [];
  const response = await fetch(feedUrl, {
    headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml", "User-Agent": "WorldBrief/1.0 (+https://global-news-ai-tau.vercel.app)" },
    cache: "force-cache",
    next: { revalidate: 120 },
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error(`RSS_${id}_HTTP_${response.status}`);
  const xml = await response.text();
  const items = xml.match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi) || [];
  return items.flatMap(item => {
    const title = xmlTag(item, "title");
    const linkTag = item.match(/<(?:[\w.-]+:)?link\b[^>]*href=["']([^"']+)["'][^>]*\/?\s*>/i);
    const url = safeUrl(linkTag ? decodeXml(linkTag[1]) : xmlTag(item, "link"));
    const host = url ? new URL(url).hostname.toLowerCase() : "";
    const publisher = publishers[id];
    if (!title || !url || !(host === publisher.domain || host.endsWith("." + publisher.domain))) return [];
    const date = xmlTag(item, "pubDate") || xmlTag(item, "published") || xmlTag(item, "updated") || xmlTag(item, "dc:date");
    const imageMatch = item.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*\burl=["']([^"']+)["']/i);
    return [{
      id: url, title, url,
      imageUrl: safeUrl(imageMatch ? decodeXml(imageMatch[1]) : null),
      publishedAt: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : null,
      publisherName: publisher.name, publisherUrl: `https://www.${publisher.domain}`,
      category: "Top Stories",
    }];
  });
}

async function getGoogleNewsPublisherRss(id: PublisherId) {
  const publisher = publishers[id];
  const language = id === "dainik-bhaskar" || id === "dainik-jagran" ? "hi" : "en";
  const params = new URLSearchParams({
    q: `site:${publisher.domain}`,
    hl: language === "hi" ? "hi-IN" : "en-IN",
    gl: "IN",
    ceid: language === "hi" ? "IN:hi" : "IN:en",
  });
  const response = await fetch(`https://news.google.com/rss/search?${params.toString()}`, {
    headers: { Accept: "application/rss+xml, application/xml, text/xml", "User-Agent": "Mozilla/5.0 (compatible; WorldBrief/1.0)" },
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(`GOOGLE_NEWS_${id}_HTTP_${response.status}`);
  const xml = await response.text();
  const items = xml.match(/<item\\b[\\s\\S]*?<\\/item>/gi) || [];
  return items.flatMap(item => {
    const title = xmlTag(item, "title");
    const link = safeUrl(xmlTag(item, "link"));
    const sourceMatch = item.match(/<source\\b[^>]*url=["']([^"']+)["'][^>]*>([\\s\\S]*?)<\\/source>/i);
    const sourceUrl = safeUrl(sourceMatch ? decodeXml(sourceMatch[1]) : null);
    const sourceHost = sourceUrl ? new URL(sourceUrl).hostname.toLowerCase() : "";
    if (!title || !link || !sourceUrl || !(sourceHost === publisher.domain || sourceHost.endsWith("." + publisher.domain))) return [];
    const date = xmlTag(item, "pubDate");
    const imageMatch = item.match(/<(?:media:content|media:thumbnail|enclosure)\\b[^>]*\\burl=["']([^"']+)["']/i);
    return [{
      id: link,
      title: title.replace(/\\s+-\\s+[^-]+$/, "").trim(),
      url: link,
      imageUrl: safeUrl(imageMatch ? decodeXml(imageMatch[1]) : null),
      publishedAt: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : null,
      publisherName: publisher.name,
      publisherUrl: sourceUrl,
      category: "Top Stories",
    }];
  });
}

async function getPublisherEdition(id: PublisherId) {
  try {
    const rss = await getPublisherRss(id);
    if (rss.length) return { id, articles: rss, source: "Publisher RSS", failed: false };
  } catch {
    // Try a separate publisher-filtered Google News RSS index next.
  }
  try {
    const indexedRss = await getGoogleNewsPublisherRss(id);
    if (indexedRss.length) return { id, articles: indexedRss, source: "Google News publisher-filtered RSS", failed: false };
  } catch {
    // Continue to GDELT as the final independent fallback.
  }
  try {
    const publisher = publishers[id];
    const indexed = await fetchGdeltArticles(`domain:${publisher.domain}`, "100", "7d");
    const articles = indexed.flatMap(item => {
      const url = safeUrl(item.url);
      const host = url ? new URL(url).hostname.toLowerCase() : "";
      if (!url || !item.title?.trim() || !(host === publisher.domain || host.endsWith("." + publisher.domain))) return [];
      return [{
        id: url, title: item.title.trim(), url, imageUrl: safeUrl(item.socialimage),
        publishedAt: item.seendate || null, publisherName: publisher.name,
        publisherUrl: `https://www.${publisher.domain}`, category: "Top Stories",
      }];
    });
    return { id, articles, source: articles.length ? "GDELT public news index" : "No indexed headlines", failed: false };
  } catch {
    return { id, articles: [], source: "Unavailable", failed: true };
  }
}

function publisherForDomain(value?: string) {
  if (!value) return null;
  const domain = value.toLowerCase().replace(/^www\./, "");
  return Object.entries(publishers).find(([, publisher]) =>
    domain === publisher.domain || domain.endsWith("." + publisher.domain)
  ) as [PublisherId, (typeof publishers)[PublisherId]] | undefined;
}

export async function GET(request: NextRequest) {
  const requested = request.nextUrl.searchParams.get("publisher");
  const all = requested === "all";
  if (!requested || (!all && !(requested in publishers))) {
    return NextResponse.json({ error: "Choose a supported newspaper." }, { status: 400 });
  }

  const ids = (all ? Object.keys(publishers) : [requested]) as PublisherId[];
  // Each newspaper has its own publisher RSS first, then an independent GDELT fallback.
  // One provider outage no longer fails the complete edition.
  const results = await Promise.all(ids.map(getPublisherEdition));
  const seen = new Set<string>();
  const articles = results.flatMap(result => result.articles).filter(article => {
    if (seen.has(article.url)) return false;
    seen.add(article.url);
    return true;
  }).sort((a, b) =>
    (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0)
  );

  const unavailablePublishers = results
    .filter(result => result.failed || result.articles.length === 0)
    .map(result => publishers[result.id].name);
  if (!articles.length) {
    return NextResponse.json({
      error: "No newspaper feeds responded just now. Please refresh shortly.",
      unavailablePublishers,
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const sources = [...new Set(results.filter(result => result.articles.length).map(result => result.source))];
  return NextResponse.json({
    publisher: all ? "All 7 newspapers" : publishers[ids[0]].name,
    articles,
    fetchedAt: new Date().toISOString(),
    source: sources.join(" + "),
    partial: unavailablePublishers.length > 0,
    unavailablePublishers,
    attribution: "Headlines and links are provided by publisher RSS feeds or discovered from publicly indexed publisher pages. Full stories remain on their original newspaper websites.",
  }, { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } });
}
