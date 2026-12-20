import type { WorldBriefArticle } from "./types";

const LANGUAGE_NAMES: Record<string, string> = {
  hi: "Hindi", es: "Spanish", fr: "French", pt: "Portuguese", de: "German", it: "Italian",
  nl: "Dutch", ru: "Russian", uk: "Ukrainian", pl: "Polish", el: "Greek",
  tr: "Turkish", ar: "Arabic", he: "Hebrew", fa: "Persian", ur: "Urdu",
  bn: "Bengali", pa: "Punjabi", gu: "Gujarati", mr: "Marathi", ta: "Tamil",
  te: "Telugu", kn: "Kannada", ml: "Malayalam", ne: "Nepali", si: "Sinhala",
  zh: "Chinese", ja: "Japanese", ko: "Korean", th: "Thai", vi: "Vietnamese",
  id: "Indonesian", ms: "Malay", fil: "Filipino", sw: "Swahili", am: "Amharic",
  ha: "Hausa", yo: "Yoruba", zu: "Zulu", af: "Afrikaans", ro: "Romanian",
  hu: "Hungarian", sv: "Swedish", no: "Norwegian", da: "Danish", fi: "Finnish",
  cs: "Czech", sk: "Slovak", hr: "Croatian", sr: "Serbian", bg: "Bulgarian",
  ps: "Pashto", my: "Burmese", km: "Khmer", lo: "Lao", mn: "Mongolian",
  is: "Icelandic", ga: "Irish", cy: "Welsh", ca: "Catalan", eu: "Basque",
  sq: "Albanian", mk: "Macedonian", uz: "Uzbek", kk: "Kazakh", tg: "Tajik",
  ky: "Kyrgyz", so: "Somali", rw: "Kinyarwanda", mg: "Malagasy", sn: "Shona",
  ny: "Chichewa", st: "Sesotho", xh: "Xhosa", mi: "Maori", sm: "Samoan", to: "Tongan", fj: "Fijian",
};

type TranslationRow = { id: string; title: string };

function parseTranslationRows(raw: string): TranslationRow[] {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start < 0 || end < start) throw new Error("NEWS_TRANSLATION_INVALID_RESPONSE");
  const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
  if (!Array.isArray(parsed)) throw new Error("NEWS_TRANSLATION_INVALID_RESPONSE");
  return parsed.filter((row): row is TranslationRow =>
    Boolean(row) && typeof row.id === "string" && typeof row.title === "string" && row.title.trim().length > 0
  );
}

async function translateBatch(
  batch: WorldBriefArticle[],
  language: string,
  languageCode: string,
  apiKey: string,
): Promise<WorldBriefArticle[]> {
  const prompt =
    "Translate every news headline into " + language + " (" + languageCode + "). " +
    "Return only a JSON array. Each object must contain the exact input id and translated title. " +
    "Translate the headline naturally; preserve names, numbers, dates and factual meaning. " +
    "Do not omit any id, add facts, or return the source-language title unless it is a proper name. Headlines:\n" +
    JSON.stringify(batch.map((item) => ({ id: item.id, title: item.title })));

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
          }),
          signal: AbortSignal.timeout(18000),
        },
      );

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 500);
        console.error("[news-translation] Gemini request failed", {
          status: response.status,
          languageCode,
          attempt: attempt + 1,
          detail,
        });
        if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
          await new Promise((resolve) => setTimeout(resolve, 700));
          continue;
        }
        return batch;
      }

      const payload = await response.json() as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
      const rows = parseTranslationRows(raw);
      const byId = new Map(rows.map((row) => [row.id, row.title.trim()]));
      if (batch.some((article) => !byId.has(article.id))) {
        throw new Error("NEWS_TRANSLATION_INVALID_RESPONSE");
      }
      return batch.map((article) => ({ ...article, title: byId.get(article.id)! }));
    } catch (error) {
      console.error("[news-translation] Gemini translation attempt failed", {
        languageCode,
        attempt: attempt + 1,
        error: error instanceof Error ? error.message : "unknown",
      });
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        continue;
      }
      return batch;
    }
  }
  return batch;
}

export async function translateNewsTitles(
  articles: WorldBriefArticle[],
  languageCode: string,
): Promise<WorldBriefArticle[]> {
  if (!articles.length || languageCode === "en") return articles;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("NEWS_TRANSLATION_NOT_CONFIGURED");

  const language = LANGUAGE_NAMES[languageCode] || languageCode;
  // Small batches reduce prompt size and avoid Gemini request timeouts/rate spikes.
  const batches: WorldBriefArticle[][] = [];
  for (let i = 0; i < articles.length; i += 10) batches.push(articles.slice(i, i + 10));

  // Process in small waves to stay within provider limits while retaining parallelism.
  const translated: WorldBriefArticle[] = [];
  for (let i = 0; i < batches.length; i += 3) {
    const wave = await Promise.all(
      batches.slice(i, i + 3).map((batch) => translateBatch(batch, language, languageCode, apiKey)),
    );
    translated.push(...wave.flat());
  }
  return translated;
}
