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

  const language = request.nextUrl.searchParams.get("language") === "hi" ? "hindi" : "english";
  const selected = all ? Object.entries(publishers) : [[requested, publishers[requested as PublisherId]]];
  const domainQuery = selected.map(([, publisher]) => `domain:${publisher.domain}`).join(" OR ");
  const query = all ? `(${domainQuery})` : `domain:${selected[0][1].domain} sourcelang:${language}`;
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
      publisher: all ? "All newspaper editions" : selected[0][1].name,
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
