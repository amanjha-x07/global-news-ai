import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { runEvidenceIntelligence, validateIntelligenceInput } from "@/lib/intelligence/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 35;

const decodeFeedText = (value: string) => value
  .replace(/<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>/g, "$1")
  .replace(/<[^>]*>/g, " ")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&#(\\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
  .replace(/&#x([\\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/\\s+/g, " ").trim();

async function findRelatedReports(title: string, language: string, countryCode: string) {
  if (!title.trim() || !/^[A-Z]{2}$/.test(countryCode)) return [];
  const locale = language === "hi" ? "hi" : "en";
  const params = new URLSearchParams({
    q: '"' + title.slice(0, 180) + '"',
    hl: locale + "-" + countryCode,
    gl: countryCode,
    ceid: countryCode + ":" + locale,
  });
  try {
    const response = await fetch("https://news.google.com/rss/search?" + params.toString(), {
      headers: { Accept: "application/rss+xml, application/xml, text/xml", "User-Agent": "WorldBrief/1.0" },
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return [];
    const xml = await response.text();
    const blocks = xml.match(/<item(?:\\s[^>]*)?>[\\s\\S]*?<\\/item>/gi) || [];
    const results = blocks.slice(0, 12).flatMap((block, index) => {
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
        id: "related" + index,
        title: headline.slice(0, 280),
        publisher: publisher.slice(0, 100),
        url,
        publishedAt: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : null,
        excerpt: excerpt.length > 40 ? excerpt : null,
      }];
    });
    return results;
  } catch {
    return [];
  }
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
    if (input.domain === "research" && typeof body.countryCode === "string") {
      const countryCode = body.countryCode.toUpperCase();
      if (/^[A-Z]{2}$/.test(countryCode)) {
        const related = await findRelatedReports(input.sources[0].title, input.language, countryCode);
        const knownUrls = new Set(input.sources.map(source => source.url));
        const additions = related.filter(source => !knownUrls.has(source.url)).slice(0, Math.max(0, 8 - input.sources.length));
        analysisSources = [...input.sources, ...additions];
      }
    }
    const result = await runEvidenceIntelligence({ ...input, sources: analysisSources });
    return NextResponse.json({ result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "INTELLIGENCE_NOT_CONFIGURED") return NextResponse.json({ error: "Evidence Intelligence is not configured. Add GEMINI_API_KEY to the deployment environment." }, { status: 503 });
    if (code === "INTELLIGENCE_RATE_LIMITED") return NextResponse.json({ error: "StoryLens AI is temporarily at its free usage limit. Please try again shortly." }, { status: 429 });
    if (code === "INTELLIGENCE_API_KEY_REJECTED") return NextResponse.json({ error: "StoryLens AI key was rejected by Gemini. Check the GEMINI_API_KEY in Vercel Environment Variables." }, { status: 503 });
    if (code === "INTELLIGENCE_PROVIDER_BUSY") return NextResponse.json({ error: "Gemini is temporarily busy. StoryLens tried its backup model too; please retry shortly." }, { status: 503 });
    if (code === "INTELLIGENCE_INVALID_RESPONSE") return NextResponse.json({ error: "The AI provider did not return a readable StoryLens report. Please retry shortly." }, { status: 502 });
    if (code === "INTELLIGENCE_UPSTREAM_ERROR") return NextResponse.json({ error: "The analysis provider returned an unsupported response. Please retry shortly." }, { status: 502 });
    return NextResponse.json({ error: "The analysis could not be completed. Check the source records and try again." }, { status: 502 });
  }
}
