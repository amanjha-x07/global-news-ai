import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { runEvidenceIntelligence, validateIntelligenceInput } from "@/lib/intelligence/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 35;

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
    const result = await runEvidenceIntelligence(input);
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
