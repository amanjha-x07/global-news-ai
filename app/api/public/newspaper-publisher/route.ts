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
    try {
      let articles = await getTheHinduRss();
      let source = "The Hindu publisher RSS";
      if (!articles.length) {
        articles = await getTheHinduGdeltFallback();
        source = "GDELT public news index (The Hindu domain)";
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
    } catch {
      return NextResponse.json({
        error: "WorldBrief could not retrieve The Hindu headlines from its RSS feed or the backup news index. Please refresh shortly.",
      }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }
  }

  const language = request.nextUrl.searchParams.get("language") === "hi" ? "hindi" : "english";
  const selectedPublisher = all ? null : publishers[requested as PublisherId];
  const domainQuery = Object.values(publishers).map(publisher => `domain:${publisher.domain}`).join(" OR ");
  const query = all ? `(${domainQuery})` : `domain:${selectedPublisher!.domain} sourcelang:${language}`;
  const params = new URLSearchParams({
    query,
    mode: "artlist",
    format: "json",
    maxrecords: all ? "250" : "75",
    sort: "datedesc",
    timespan: "1d",
  });

  try {
    const response = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?${params.toString()}`, {
      headers: { Accept: "application/json", "User-Agent": "WorldBrief/1.0 (news discovery)" },
      cache: "no-store",
      signal: AbortSignal.timeout(18000),
    });

    if (response.status === 429) {
      return NextResponse.json(
        { error: "The news index is receiving too many requests. Please wait a few seconds and refresh." },
        { status: 429, headers: { "Retry-After": "5", "Cache-Control": "no-store" } }
      );
    }
    if (!response.ok) {
      return NextResponse.json(
        { error: `The news index returned an error (${response.status}). Please refresh shortly.` },
        { status: 502 }
      );
    }

    const raw = await response.text();
    let payload: GdeltResponse;
    try { payload = JSON.parse(raw) as GdeltResponse; }
    catch {
      return NextResponse.json({ error: "The news index returned an unreadable response. Please refresh shortly." }, { status: 502 });
    }

    const articles = (payload.articles || []).flatMap(item => {
      const url = safeUrl(item.url);
      const matched = publisherForDomain(item.domain || (url ? new URL(url).hostname : ""));
      if (!url || !item.title?.trim() || !matched) return [];
      const [publisherId, publisher] = matched;
      if (!all && publisherId !== requested) return [];
      return [{
        id: url,
        title: item.title.trim(),
        url,
        imageUrl: safeUrl(item.socialimage),
        publishedAt: item.seendate || null,
        publisherName: publisher.name,
        publisherUrl: `https://www.${publisher.domain}`,
        category: "Top Stories",
      }];
    });

    return NextResponse.json({
      publisher: all ? "All newspaper editions" : selectedPublisher!.name,
      articles,
      fetchedAt: new Date().toISOString(),
      source: "GDELT public news index",
      attribution: "Headlines and links are discovered from publicly indexed publisher pages. Full articles remain on the publisher's website.",
    }, {
      headers: { "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300" },
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json({
      error: timedOut
        ? "The news index took too long to respond. Please refresh in a moment."
        : "WorldBrief could not connect to the news index. Please check again shortly.",
    }, { status: 502 });
  }
}
