"use client";

import { useEffect, useState } from "react";

type PublicArticle = {
  id: string;
  title: string;
  url: string;
  publishedAt: string | null;
  imageUrl: string | null;
  publisherName: string;
  category: string | null;
};

export default function PublicNewsPreview() {
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [articles, setArticles] = useState<PublicArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/public/news?country=IN&language=${language}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Headlines are temporarily unavailable.");
        setArticles((payload.articles || []).slice(0, 6));
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Headlines are temporarily unavailable.");
        setArticles([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [language]);

  function dateLabel(value: string | null) {
    if (!value) return "Date unavailable";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Date unavailable"
      : new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
  }

  return (
    <section className="border-y border-[#dedbd4] bg-[#eeece6]">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex flex-col gap-4 border-b border-[#242424] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">Open news desk · No account needed</p>
            <h2 className="mt-2 font-serif text-4xl tracking-[-.04em] sm:text-5xl">See what’s happening.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#77736d]">Explore public headlines before you sign in. Every headline links to its original publisher.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setLanguage("en")} aria-pressed={language === "en"} className={`min-h-10 border px-4 text-xs font-semibold ${language === "en" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>English</button>
            <button type="button" onClick={() => setLanguage("hi")} aria-pressed={language === "hi"} className={`min-h-10 border px-4 text-xs font-semibold ${language === "hi" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>हिन्दी</button>
          </div>
        </div>
        {loading ? (
          <p className="py-12 text-center text-sm text-[#77736d]">Loading public headlines…</p>
        ) : error ? (
          <div role="status" className="mt-6 border border-[#d8d4cc] bg-[#f7f5f0] p-5 text-sm text-[#625f59]">{error} <a href="/trending" className="ml-1 font-semibold text-[#a3292e] underline underline-offset-4">Open news desk ↗</a></div>
        ) : articles.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#77736d]">No matching public headlines were returned for this language right now.</p>
        ) : (
          <div className="mt-2 grid gap-x-8 md:grid-cols-2">
            {articles.map((article, index) => (
              <article key={article.id} className="flex min-w-0 gap-4 border-b border-[#d2cec6] py-5">
                <span className="pt-1 font-serif text-sm text-[#a3292e]">{String(index + 1).padStart(2, "0")}</span>
                {article.imageUrl ? <img src={article.imageUrl} alt={article.title} loading="lazy" referrerPolicy="no-referrer" className="h-20 w-28 shrink-0 bg-[#e5e1d9] object-cover sm:h-24 sm:w-36" /> : <div aria-label="WorldBrief story image placeholder" className="flex h-20 w-28 shrink-0 items-end bg-[linear-gradient(135deg,#292725,#77736d)] p-2 text-[9px] font-bold uppercase tracking-[.12em] text-white sm:h-24 sm:w-36">WorldBrief</div>}
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[.13em] text-[#a3292e]">{article.publisherName} · {dateLabel(article.publishedAt)}</p>
                  <h3 className="mt-2 font-serif text-xl leading-snug tracking-tight">{article.title}</h3>
                  <a href={article.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex text-xs font-bold text-[#a3292e] underline underline-offset-4">Read at original publisher ↗</a>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="mt-5 flex flex-col gap-3 border-t border-[#d2cec6] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[10px] leading-5 text-[#77736d]">Headline metadata via GDELT Project. Original reporting and media remain with their respective publishers.</p>
          <a href="/trending" className="text-sm font-semibold text-[#a3292e] underline underline-offset-4">Explore all available headlines ↗</a>
        </div>
      </div>
    </section>
  );
}
