import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getGlobalHeadlines } from "@/lib/news/provider";
import type { WorldBriefArticle } from "@/lib/news/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type GeneratedQuestion = {
  topic: string;
  difficulty: "Easy" | "Medium" | "Hard";
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  sourceUrl: string;
};

const ALLOWED_TOPICS = [
  "International Relations", "Economy & Banking", "Science & Technology",
  "Sports", "Environment & Climate", "Government & Policy",
  "Health", "Education", "Culture & Entertainment", "Other Current Affairs"
];

function cleanJson(value: string) {
  return value.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
}

function validateQuestions(value: unknown, articles: WorldBriefArticle[]) {
  if (!Array.isArray(value)) return [];
  const byUrl = new Map(articles.map(article => [article.url, article]));
  const seen = new Set<string>();
  const output: Array<Record<string, unknown>> = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const q = raw as Partial<GeneratedQuestion>;
    const source = typeof q.sourceUrl === "string" ? byUrl.get(q.sourceUrl) : undefined;
    if (!source || typeof q.question !== "string" || q.question.length < 12 || !Array.isArray(q.options) || q.options.length !== 4) continue;
    if (!q.options.every(option => typeof option === "string" && option.trim().length > 0)) continue;
    if (!Number.isInteger(q.answer) || (q.answer as number) < 0 || (q.answer as number) > 3) continue;
    if (!["Easy", "Medium", "Hard"].includes(q.difficulty || "")) continue;
    const topic = ALLOWED_TOPICS.includes(q.topic || "") ? q.topic! : "Other Current Affairs";
    const fingerprint = q.question.trim().toLowerCase();
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    output.push({
      id: 100000 + output.length,
      topic,
      difficulty: q.difficulty,
      question: q.question.trim(),
      options: q.options.map(option => option.trim()),
      answer: q.answer,
      explanation: typeof q.explanation === "string" ? q.explanation.trim() : `The report was published by ${source.publisherName}.`,
      sourceUrl: source.url,
      sourcePublisher: source.publisherName,
      sourceDate: source.publishedAt ? new Date(source.publishedAt).toLocaleDateString("en-GB") : undefined
    });
  }
  return output;
}

export async function GET(request: Request) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return NextResponse.json({ error: "Please sign in to generate your country quiz." }, { status: 401 });
  const supabase = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid. Please sign in again." }, { status: 401 });
  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("country_code,preferred_language").eq("id", user.id).maybeSingle();
  if (profileError || !profile) return NextResponse.json({ error: "Your country preference could not be loaded." }, { status: 400 });
  const countryCode = String(profile.country_code || "IN").toUpperCase();
  const language = profile.preferred_language === "hi" ? "hi" : profile.preferred_language === "en" ? "en" : null;
  if (!language) return NextResponse.json({ error: "Quiz generation currently supports English and Hindi source feeds." }, { status: 422 });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "The country-wise question generator needs GEMINI_API_KEY in Vercel Environment Variables. Add the key and redeploy." }, { status: 503 });

  try {
    const articles = await getGlobalHeadlines(language, countryCode);
    if (articles.length < 12) return NextResponse.json({ error: `Only ${articles.length} recent local news sources were found for this country. Try again later.` }, { status: 422 });
    const sourceArticles = articles.slice(0, 250).map((article, index) => ({
      id: index + 1, title: article.title, publisher: article.publisherName,
      date: article.publishedAt, url: article.url, category: article.category
    }));
    const prompt = `Create a current-affairs MCQ bank for country edition ${countryCode}. Use ONLY the supplied news headlines and metadata. Do not use outside knowledge, invent facts, or infer details not explicitly stated. Each question must test a concrete fact stated in its source headline. Create up to 250 distinct questions across available topics. Aim for 25 questions per available topic and at least 50 Easy, 50 Medium and 50 Hard questions when the supplied source coverage supports it. Do not invent or pad questions when the sources do not support those counts. Exactly 4 options and one correct answer. Distractors must be plausible and clearly incorrect. Use only these topics: ${ALLOWED_TOPICS.join(", ")}. Each sourceUrl must exactly match one supplied article URL, and the correct answer must be supported by that headline. Return ONLY JSON: {"questions":[{"topic":"...","difficulty":"Easy|Medium|Hard","question":"...","options":["...","...","...","..."],"answer":0,"explanation":"...","sourceUrl":"..."}]}.\n\nNEWS SOURCES:\n${JSON.stringify(sourceArticles)}`;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 24000 }
      }),
      signal: AbortSignal.timeout(50000)
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error("Gemini quiz generation failed", response.status, detail.slice(0, 400));
      return NextResponse.json({ error: "The AI question generator is temporarily unavailable. Please try again later." }, { status: 502 });
    }
    const payload = await response.json();
    const generatedText = payload?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
    let parsed: { questions?: unknown };
    try { parsed = JSON.parse(cleanJson(generatedText)); }
    catch { return NextResponse.json({ error: "The AI question generator returned an invalid paper. Please try again." }, { status: 502 }); }
    const questions = validateQuestions(parsed.questions, articles);
    if (questions.length < 12) return NextResponse.json({ error: "The available news did not produce enough source-linked questions yet. Please try again later." }, { status: 422 });
    return NextResponse.json({ countryCode, language, questions, generatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Country quiz generation error", error);
    return NextResponse.json({ error: "Country-specific questions could not be generated right now. Please try again later." }, { status: 502 });
  }
}
