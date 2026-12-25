import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getGlobalHeadlines, getGoogleNewsHeadlines } from "@/lib/news/provider";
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

function normalizeSourceUrl(value: string) {
  try {
    const parsed = new URL(value);
    parsed.hash = "";
    parsed.search = "";
    return parsed.toString().replace(/\/$/, "").toLowerCase();
  } catch {
    return value.trim().replace(/\/$/, "").toLowerCase();
  }
}

function validateQuestions(value: unknown, articles: WorldBriefArticle[]) {
  if (!Array.isArray(value)) return [];
  const byUrl = new Map(articles.map(article => [normalizeSourceUrl(article.url), article]));
  const seen = new Set<string>();
  const output: Array<Record<string, unknown>> = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const q = raw as Partial<GeneratedQuestion>;
    const source = typeof q.sourceUrl === "string" ? byUrl.get(normalizeSourceUrl(q.sourceUrl)) : undefined;
    if (!source || typeof q.question !== "string" || q.question.trim().length < 12 || !Array.isArray(q.options) || q.options.length !== 4) continue;
    if (!q.options.every(option => typeof option === "string" && option.trim().length > 0)) continue;
    if (!Number.isInteger(q.answer) || (q.answer as number) < 0 || (q.answer as number) > 3) continue;
    if (!["Easy", "Medium", "Hard"].includes(q.difficulty || "")) continue;
    const topic = ALLOWED_TOPICS.includes(q.topic || "") ? q.topic! : "Other Current Affairs";
    const fingerprint = q.question.trim().toLowerCase().replace(/\s+/g, " ");
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    output.push({
      topic, difficulty: q.difficulty, question: q.question.trim(),
      options: q.options.map(option => option.trim()), answer: q.answer,
      explanation: typeof q.explanation === "string" && q.explanation.trim()
        ? q.explanation.trim()
        : `The report was published by ${source.publisherName}.`,
      sourceUrl: source.url, sourcePublisher: source.publisherName,
      sourceDate: source.publishedAt ? new Date(source.publishedAt).toLocaleDateString("en-GB") : undefined
    });
  }
  return output;
}

async function generateBatch(apiKey: string, countryCode: string, languageCode: string, articles: WorldBriefArticle[]) {
  const sources = articles.map(article => ({
    title: article.title,
    excerpt: article.sourceExcerpt || "",
    publisher: article.publisherName,
    date: article.publishedAt,
    url: article.url,
    category: article.category
  }));
  const languageName = new Intl.DisplayNames(["en"], { type: "language" }).of(languageCode) || languageCode;
  const prompt = \`Create up to 25 distinct, useful current-affairs MCQs for the \${countryCode} country edition. Write every question, option and explanation in \${languageName} (\${languageCode}). Use the supplied headline AND its RSS excerpt as source evidence. The excerpt is part of the source record, not outside knowledge. Every correct answer must be directly supported by that source record; never infer missing names, dates, figures, causes or outcomes. Do not invent facts or use outside knowledge. Skip a source only when its headline and excerpt together do not support a clear factual question. Aim to create as many well-supported, non-duplicate questions as possible, normally one per informative report; do not create multiple paraphrases of the same fact. Distribute questions across available topics and Easy, Medium, Hard levels, with a balanced mix where evidence allows. Exactly four distinct options and one correct answer. Make distractors plausible but clearly contradicted by the source or not stated; never make another option also correct. The explanation must state the supported fact, and sourceUrl must exactly match one supplied URL. Use only these topics: \${ALLOWED_TOPICS.join(", ")}. Return ONLY JSON in this shape: {\"questions\":[{\"topic\":\"...\",\"difficulty\":\"Easy|Medium|Hard\",\"question\":\"...\",\"options\":[\"...\",\"...\",\"...\",\"...\"],\"answer\":0,\"explanation\":\"...\",\"sourceUrl\":\"...\"}]}.\\n\\nNEWS SOURCES:\\n\${JSON.stringify(sources)}\`;
  const models = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
  let lastError = "AI question generation failed.";
  for (const model of models) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 8192 }
        }),
        signal: AbortSignal.timeout(18000)
      });
      if (!response.ok) {
        const detail = await response.text();
        console.error("Gemini quiz model failed", model, response.status, detail.slice(0, 220));
        lastError = response.status === 429
          ? "The free AI quiz limit is temporarily busy. Please wait a little and retry."
          : `AI question generation failed (${response.status}).`;
        continue;
      }
      const payload = await response.json();
      const candidate = payload?.candidates?.[0];
      const generatedText = candidate?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
      if (!generatedText) {
        lastError = "AI returned an empty question batch.";
        continue;
      }
      const parsed = JSON.parse(cleanJson(generatedText)) as { questions?: unknown };
      const validated = validateQuestions(parsed.questions, articles);
      if (validated.length) return validated;
      lastError = "AI did not return source-verifiable questions for this batch.";
    } catch (error) {
      lastError = error instanceof Error ? error.message : "AI question generation failed.";
    }
  }
  throw new Error(lastError);
}

export async function GET(request: Request) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return NextResponse.json({ error: "Please sign in to generate your country quiz." }, { status: 401 });

  try {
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
    // Current question text is generated in English; Hindi source headlines are used for India's Hindi edition.
    const rawLanguage = typeof profile.preferred_language === "string" ? profile.preferred_language.trim().replace("_", "-") : "en";
    const language = /^[a-z]{2,3}(-[a-z]{2})?$/i.test(rawLanguage) ? rawLanguage.toLowerCase().split("-")[0] : "en";
    const sourceLanguage = countryCode === "IN" && language === "hi" ? "hi" : "en";
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "The AI quiz service is not configured. Add GEMINI_API_KEY to the Vercel project environment and redeploy." }, { status: 503 });

    // Start with the selected country's Google News RSS edition. This is faster
    // and avoids waiting for GDELT before the quiz can begin collecting current reports.
    let articles: WorldBriefArticle[] = [];
    try {
      articles = await getGoogleNewsHeadlines(countryCode, sourceLanguage, undefined, undefined, false);
    } catch (error) {
      console.warn("Quiz country RSS source unavailable", error instanceof Error ? error.message : "unknown");
    }
    // Supplement RSS even when it returns more than the minimum. A small RSS
    // response can otherwise produce only a handful of questions and prevent
    // the quiz from ever building a full paper. Keep RSS first, then add
    // distinct GDELT reports up to the generation pool limit.
    if (articles.length < 120) {
      try {
        const gdeltArticles = await getGlobalHeadlines(sourceLanguage, countryCode);
        const merged = new Map<string, WorldBriefArticle>();
        for (const article of [...articles, ...gdeltArticles]) {
          const key = normalizeSourceUrl(article.url);
          if (key && !merged.has(key)) merged.set(key, article);
        }
        articles = Array.from(merged.values()).slice(0, 240);
      } catch (error) {
        console.warn("Quiz GDELT supplement unavailable", error instanceof Error ? error.message : "unknown");
      }
    }
    if (articles.length < 12) {
      return NextResponse.json({ error: `The ${countryCode} news sources returned only ${articles.length} usable current-affairs reports. Please retry shortly.` }, { status: 422 });
    }

    const batches: WorldBriefArticle[][] = [];
    for (let index = 0; index < Math.min(articles.length, 240); index += 60) {
      batches.push(articles.slice(index, index + 60));
    }
    const settled = await Promise.allSettled(batches.map(batch => generateBatch(apiKey, countryCode, language, batch)));
    const failedBatches = settled.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    if (settled.every(result => result.status === "rejected")) {
      const reason = failedBatches[0]?.reason;
      throw new Error(reason instanceof Error ? reason.message : "AI could not generate questions from the latest news. Please retry.");
    }
    const generated = settled.flatMap(result => result.status === "fulfilled" ? result.value : []);
    const seen = new Set<string>();
    const questions = generated
      .filter(question => {
        const fingerprint = String(question.question).toLowerCase().replace(/\s+/g, " ").trim();
        if (seen.has(fingerprint)) return false;
        seen.add(fingerprint);
        return true;
      })
      .slice(0, 100)
      .map((question, index) => ({ ...question, id: 100000 + index }));

    if (!questions.length) {
      return NextResponse.json({ error: "No source-verified questions could be generated from the latest local headlines. Please try again later." }, { status: 422 });
    }

    return NextResponse.json({
      countryCode, language, questions,
      coverage: { articles: articles.length, successfulBatches: settled.filter(result => result.status === "fulfilled").length, totalBatches: batches.length },
      generatedAt: new Date().toISOString()
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Country quiz generation error", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Country-specific questions could not be generated right now." }, { status: 502 });
  }
}
