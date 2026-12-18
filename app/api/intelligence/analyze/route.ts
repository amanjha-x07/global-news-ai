import { NextRequest, NextResponse } from "next/server";
import { runEvidenceIntelligence, validateIntelligenceInput } from "@/lib/intelligence/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 35;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = validateIntelligenceInput(body);
    if (!input) return NextResponse.json({ error: "Provide a supported section, English or Hindi, and 1–8 source records with valid original URLs." }, { status: 400 });
    const result = await runEvidenceIntelligence(input);
    return NextResponse.json({ result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "INTELLIGENCE_NOT_CONFIGURED") return NextResponse.json({ error: "Evidence Intelligence is not configured. Add GEMINI_API_KEY to the deployment environment." }, { status: 503 });
    if (code === "INTELLIGENCE_UPSTREAM_ERROR") return NextResponse.json({ error: "The analysis provider is temporarily unavailable." }, { status: 502 });
    return NextResponse.json({ error: "The analysis could not be completed. Check the source records and try again." }, { status: 502 });
  }
}
