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
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 429) throw new Error("RATE_LIMIT");
  if (!response.ok) throw new Error(`GDELT_HTTP_${response.status}`);
  let payload: GdeltResponse;
  try { payload = JSON.parse(await response.text()) as GdeltResponse; }
  catch { throw new Error("GDELT_INVALID_RESPONSE"); }
  return payload.articles || [];
}

async function fetchInBatches<T, R>(items: T[], batchSize: number, worker: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = [];
  for (let index = 0; index < items.length; index += batchSize) {
    results.push(...await Promise.allSettled(items.slice(index, index + batchSize).map(worker)));
  }
  return results;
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

  // The Hindu has a publisher-provided RSS feed, so do not make its edition
  // depend on the third-party GDELT index.
  if (requested === "the-hindu") {
    let articles: Awaited<ReturnType<typeof getTheHinduRss>> = [];
    let source = "The Hindu publisher RSS";
    try {
      articles = await getTheHinduRss();
    } catch {
      // A publisher RSS outage must not prevent the independent index fallback.
    }
    if (!articles.length) {
      try {
        articles = await getTheHinduGdeltFallback();
        source = "GDELT public news index (The Hindu domain)";
      } catch {
        return NextResponse.json({
          error: "The Hindu's live feed is temporarily unavailable. Please try again shortly.",
        }, { status: 502, headers: { "Cache-Control": "no-store" } });
      }
    }
    return NextResponse.json({
      publisher: publishers["the-hindu"].name,
      articles,
      fetchedAt: new Date().toISOString(),
      source,
      attribution: source === "The Hindu publisher RSS"
        ? "Headlines, publication dates and links are taken from The Hindu's RSS feed. Read the full story on The Hindu's website."
        : "Headlines and links are discovered from publicly indexed The Hindu pages. Read the full story on The Hindu's website.",
    }, { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" } });
  }

  const language = request.nextUrl.searchParams.get("language") === "hi" ? "hindi" : "english";
  const selectedPublisher = all ? null : publishers[requested as PublisherId];
  const selectedIds = all ? Object.keys(publishers) as PublisherId[] : [requested as PublisherId];
  const collected: GdeltArticle[] = [];
  const failures: string[] = [];

  if (!all) {
    const publisher = publishers[requested as PublisherId];
    const queries = [`domain:${publisher.domain} sourcelang:${language}`, `domain:${publisher.domain}`];
    for (const query of queries) {
      try {
        const articles = await fetchGdeltArticles(query, "100", "7d");
        collected.push(...articles);
        if (articles.length) break;
      } catch (error) {
        failures.push(error instanceof Error ? error.message : "UPSTREAM_ERROR");
        if (failures.includes("RATE_LIMIT")) break;
      }
    }
  } else {
    const domainItems = selectedIds.map(id => ({ id, domain: publishers[id].domain }));
    const results = await fetchInBatches(domainItems, 3, async item => ({
      id: item.id,
      articles: await fetchGdeltArticles(`domain:${item.domain}`, "60", "7d"),
    }));
    for (const result of results) {
      if (result.status === "fulfilled") collected.push(...result.value.articles);
      else failures.push(result.reason instanceof Error ? result.reason.message : "UPSTREAM_ERROR");
    }
  }

  if (!collected.length && failures.includes("RATE_LIMIT")) {
    return NextResponse.json(
      { error: "The news index is busy right now. Please wait a few seconds and refresh." },
      { status: 429, headers: { "Retry-After": "8", "Cache-Control": "no-store" } }
    );
  }
  if (!collected.length && failures.length) {
    const timedOut = failures.some(value => value.includes("TimeoutError") || value.includes("AbortError"));
    return NextResponse.json({
      error: timedOut
        ? "The newspaper service is taking longer than usual. Please refresh shortly."
        : "The newspaper service is temporarily unavailable. Please try again shortly.",
    }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }

  const seen = new Set<string>();
  const articles = collected.flatMap(item => {
    const url = safeUrl(item.url);
    const matched = publisherForDomain(item.domain || (url ? new URL(url).hostname : ""));
    if (!url || !item.title?.trim() || !matched || seen.has(url)) return [];
    const [publisherId, publisher] = matched;
    if (!all && publisherId !== requested) return [];
    seen.add(url);
    return [{
      id: url, title: item.title.trim(), url, imageUrl: safeUrl(item.socialimage),
      publishedAt: item.seendate || null, publisherName: publisher.name,
      publisherUrl: `https://www.${publisher.domain}`, category: "Top Stories",
    }];
  }).sort((a, b) => (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0));

  return NextResponse.json({
    publisher: all ? "All newspaper editions" : selectedPublisher!.name,
    articles,
    fetchedAt: new Date().toISOString(),
    source: "GDELT public news index",
    partial: all && failures.length > 0,
    unavailablePublishers: all ? selectedIds.filter(id => !articles.some(article => article.publisherName === publishers[id].name)).map(id => publishers[id].name) : [],
    attribution: "Headlines and links are discovered from publicly indexed publisher pages. Full articles remain on the publisher's website.",
  }, { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" } });
}
}
