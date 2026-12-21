import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { runEvidenceIntelligence, validateIntelligenceInput } from "@/lib/intelligence/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 35;

const decodeFeedText = (value: string) => value
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/<[^>]*>/g, " ")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
  .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/\s+/g, " ").trim();

async function findRelatedReports(title: string, language: string, countryCode: string, exactEvent = false) {
  if (!title.trim() || !/^[A-Z]{2}$/.test(countryCode)) return [];
  const locale = language === "hi" ? "hi" : "en";
  const words = title.toLocaleLowerCase().replace(/[^\\p{L}\\p{N} ]/gu, " ").split(/\\s+/).filter(Boolean);
  const stopWords = new Set(["the","a","an","to","in","on","at","of","for","and","with","from","by","is","are","will","be","this","that","india"]);
  const distinctive = words.filter(word => word.length > 2 && !stopWords.has(word));
  const phrase = distinctive.slice(0, 5).join(" ");
  const queries = exactEvent
    ? [...new Set([\x60"\x60 + title.slice(0, 150) + \x60"\x60, \x60"\x60 + phrase + \x60" Delhi\x60, distinctive.slice(0, 7).join(" ")])]
    : [title.slice(0, 180)];
  const canonicalUrl = (value: string) => {
    try {
      const url = new URL(value); url.hash = "";
      for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ocid|ref|source)/i.test(key)) url.searchParams.delete(key);
      return url.toString().replace(/\\/$/, "").toLowerCase();
    } catch { return value.trim().toLowerCase(); }
  };
  const fetchQuery = async (query: string) => {
    const params = new URLSearchParams({
      q: query,
      hl: locale + "-" + countryCode,
      gl: countryCode,
      ceid: countryCode + ":" + locale,
    });
    try {
      const response = await fetch("https://news.google.com/rss/search?" + params.toString(), {
        headers: { Accept: "application/rss+xml, application/xml, text/xml", "User-Agent": "WorldBrief/1.0" },
        cache: "no-store",
        signal: AbortSignal.timeout(2600),
      });
      if (!response.ok) return [];
      const xml = await response.text();
      const blocks = xml.match(/<item(?:\\s[^>]*)?>[\\s\\S]*?<\\/item>/gi) || [];
      return blocks.slice(0, 12).flatMap((block, index) => {
        const tag = (name: string) => {
          const match = block.match(new RegExp("<" + name + "(?:\\\\s[^>]*)?>([\\\\s\\S]*?)</" + name + ">", "i"));
          return match ? decodeFeedText(match[1]) : "";
        };
        const rawTitle = tag("title");
        const publisher = rawTitle.match(/\\s+-\\s+([^-]+)$/)?.[1]?.trim() || "Google News";
        const headline = rawTitle.replace(/\\s+-\\s+[^-]+$/, "").trim();
        const url = tag("link");
        if (!headline || !/^https?:\\/\\//i.test(url)) return [];
        const excerpt = tag("description").slice(0, 1200);
        const date = tag("pubDate");
        return [{
          id: "related" + index + "-" + Math.abs(query.length),
          title: headline.slice(0, 280),
          publisher: publisher.slice(0, 100),
          url,
          publishedAt: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : null,
          excerpt: excerpt.length > 40 ? excerpt : null,
        }];
      });
    } catch { return []; }
  };
  const batches = await Promise.all(queries.map(fetchQuery));
  const seen = new Set<string>();
  return batches.flat().filter(source => {
    const key = canonicalUrl(source.url);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 24);
}
export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !supabaseUrl || !publishableKey) {
    return NextResponse.json({ error: "Sign in to use Evidence Intelligence." }, { status: 401 });
  }
  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid. Please sign in again." }, { status: 401 });
  try {
    const body = await request.json();
    const input = validateIntelligenceInput(body);
    if (!input) return NextResponse.json({ error: "Provide a supported section, a valid language code, and 1–8 source records with valid original URLs." }, { status: 400 });
    let analysisSources = input.sources;
    if ((input.domain === "research" || input.domain === "perspectives") && typeof body.countryCode === "string") {
      const countryCode = body.countryCode.toUpperCase();
      if (/^[A-Z]{2}$/.test(countryCode)) {
        const related = await findRelatedReports(input.sources[0].title, input.language, countryCode, input.domain === "perspectives");
        const canonicalUrl = (value: string) => { try { const url = new URL(value); url.hash = ""; for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ocid|ref|source)/i.test(key)) url.searchParams.delete(key); return url.toString().replace(/\/$/, "").toLowerCase(); } catch { return value.trim().toLowerCase(); } };
        const knownUrls = new Set(input.sources.map(source => canonicalUrl(source.url)));
        const knownPublisherTitles = new Set(input.sources.map(source => source.publisher.trim().toLowerCase() + "::" + source.title.trim().toLowerCase()));
        const additions = related.filter(source => !knownUrls.has(canonicalUrl(source.url)) && !knownPublisherTitles.has(source.publisher.trim().toLowerCase() + "::" + source.title.trim().toLowerCase()))
          .slice(0, Math.max(0, 8 - input.sources.length));
        analysisSources = [...input.sources, ...additions];
      }
    }
    const result = await runEvidenceIntelligence({ ...input, sources: analysisSources });
    return NextResponse.json({ result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "UNKNOWN";
    // Keep provider/configuration details in server logs only. Public responses
    // must never expose model names, API keys, deployment settings, or internals.
    console.error("[WorldBrief] Intelligence request failed:", code);
    if (code === "INTELLIGENCE_NOT_CONFIGURED") {
      return NextResponse.json({ error: "This feature is temporarily unavailable. Please try again later." }, { status: 503 });
    }
    if (code === "INTELLIGENCE_RATE_LIMITED" || code === "INTELLIGENCE_PROVIDER_BUSY") {
      return NextResponse.json({ error: "We couldn't prepare this report right now. Please try again in a little while. Your selected story is still available." }, { status: 503 });
    }
    if (code === "INTELLIGENCE_API_KEY_REJECTED" || code === "INTELLIGENCE_UPSTREAM_ERROR") {
      return NextResponse.json({ error: "We couldn't complete this report right now. Please try again later." }, { status: 502 });
    }
    if (code === "INTELLIGENCE_INVALID_RESPONSE") {
      return NextResponse.json({ error: "This report couldn't be prepared properly. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ error: "Something interrupted the report. Please try again; your selected story is still available." }, { status: 502 });
  }
}
