import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getGlobalHeadlines } from "@/lib/news/provider";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !supabaseUrl || !publishableKey) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid. Please sign in again." }, { status: 401 });
  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("preferred_language").eq("id", user.id).maybeSingle();
  if (profileError || !profile) return NextResponse.json({ error: "Your language preference could not be loaded." }, { status: 400 });
  const language = profile.preferred_language === "hi" ? "hi" : profile.preferred_language === "en" ? "en" : null;
  if (!language) return NextResponse.json({ error: "Live news is currently available in English and Hindi. Choose one in Language & Region." }, { status: 422 });
  try {
    const articles = await getGlobalHeadlines(language);
    return NextResponse.json({ articles, language, edition: "global", fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "NEWS_PROVIDER_UPSTREAM_ERROR";
    if (code === "NEWS_PROVIDER_NOT_CONFIGURED") return NextResponse.json({ error: "The live news provider is not connected yet." }, { status: 503 });
    if (code === "NEWS_PROVIDER_RATE_LIMIT") return NextResponse.json({ error: "The news provider rate limit has been reached. Please try again later." }, { status: 429 });
    return NextResponse.json({ error: "Live news is temporarily unavailable." }, { status: 502 });
  }
}
