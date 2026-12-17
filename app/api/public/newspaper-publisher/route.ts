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
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null; }
  catch { return null; }
}

export async function GET(request: NextRequest) {
  const publisherId = request.nextUrl.searchParams.get("publisher") as PublisherId | null;
  const language = request.nextUrl.searchParams.get("language") === "hi" ? "Hindi" : "English";
  if (!publisherId || !(publisherId in publishers)) {
    return NextResponse.json({ error: "Choose a supported newspaper." }, { status: 400 });
  }
  const publisher = publishers[publisherId];
  const params = new URLSearchParams({
    query: `domain:${publisher.domain} language:${language}`,
    mode: "artlist",
    format: "json",
    maxrecords: "50",
    sort: "datedesc",
    timespan: "1d",
  });
  try {
    const response = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?${params.toString()}`, {
      headers: { Accept: "application/json", "User-Agent": "WorldBrief/1.0" },
      cache: "no-store",
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) return NextResponse.json({ error: response.status === 429 ? "News source is temporarily rate-limited. Please try again shortly." : "Publisher headlines are temporarily unavailable." }, { status: response.status === 429 ? 429 : 502 });
    const raw = await response.text();
    let payload: GdeltResponse;
    try { payload = JSON.parse(raw) as GdeltResponse; }
    catch { return NextResponse.json({ error: "The news provider returned an unreadable response." }, { status: 502 }); }
    const articles = (payload.articles || []).flatMap((item, index) => {
      const url = safeUrl(item.url);
      if (!url || !item.title?.trim()) return [];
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
    return NextResponse.json({ publisher: publisher.name, domain: publisher.domain, language, articles, fetchedAt: new Date().toISOString(), attribution: "Headlines and links are sourced from the selected publisher's publicly indexed pages. Full articles remain on the publisher's website." }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ error: "Could not reach the news provider. Please try again." }, { status: 502 });
  }
}
