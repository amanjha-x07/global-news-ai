import { NextRequest, NextResponse } from "next/server";
import { getGlobalHeadlines } from "@/lib/news/provider";
import type { NewsLanguage } from "@/lib/news/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const requestedLanguage = request.nextUrl.searchParams.get("language");
  const language: NewsLanguage = requestedLanguage === "hi" ? "hi" : "en";
  try {
    const articles = await getGlobalHeadlines(language);
    return NextResponse.json(
      { articles, language, edition: "global", publicPreview: true, fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : "NEWS_PROVIDER_UPSTREAM_ERROR";
    const status = code === "NEWS_PROVIDER_RATE_LIMIT" ? 429 : 502;
    return NextResponse.json(
      { error: status === 429 ? "The news provider is temporarily rate-limited. Please try again shortly." : "Public headlines are temporarily unavailable." },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
