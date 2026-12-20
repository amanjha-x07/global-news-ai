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

export async function translateNewsTitles(
  articles: WorldBriefArticle[],
  languageCode: string,
): Promise<WorldBriefArticle[]> {
  if (!articles.length || languageCode === "en") return articles;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("NEWS_TRANSLATION_NOT_CONFIGURED");
  const language = LANGUAGE_NAMES[languageCode] || languageCode;
  const batches: WorldBriefArticle[][] = [];
  for (let i = 0; i < articles.length; i += 25) batches.push(articles.slice(i, i + 25));
  const translatedBatches = await Promise.all(batches.map(async (batch) => {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text:
            "Translate each news headline into " + language + " (" + languageCode + "). Return only a JSON array of objects with the same id and translated title. Preserve names, numbers, dates and factual meaning. Do not add facts. Headlines:\\n" +
            JSON.stringify(batch.map((item) => ({ id: item.id, title: item.title })))
          }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok) throw new Error("NEWS_TRANSLATION_FAILED");
    const payload = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = payload.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    let rows: Array<{ id: string; title: string }> = [];
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) rows = parsed as Array<{ id: string; title: string }>;
    } catch {
      throw new Error("NEWS_TRANSLATION_INVALID_RESPONSE");
    }
    const byId = new Map(rows.filter((row) => typeof row?.id === "string" && typeof row?.title === "string").map((row) => [row.id, row.title]));
    if (batch.some((article) => !byId.get(article.id)?.trim())) throw new Error("NEWS_TRANSLATION_INVALID_RESPONSE");
    return batch.map((article) => ({ ...article, title: byId.get(article.id)!.trim() }));
  }));
  const translated = translatedBatches.flat();
  return translated;
}
