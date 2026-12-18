"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";

const publishers = [
  { id: "the-hindu", name: "The Hindu", language: "English", epaperUrl: "https://epaper.thehindu.com/reader" },
  { id: "times-of-india", name: "The Times of India", language: "English", epaperUrl: "https://epaper.indiatimes.com/" },
  { id: "indian-express", name: "The Indian Express", language: "English", epaperUrl: "https://pdf.indianexpress.com/ieepaper/" },
  { id: "hindustan-times", name: "Hindustan Times", language: "English", epaperUrl: "https://epaper.hindustantimes.com/" },
  { id: "economic-times", name: "The Economic Times", language: "English", epaperUrl: "https://epaper.indiatimes.com/" },
  { id: "dainik-bhaskar", name: "Dainik Bhaskar", language: "Hindi", epaperUrl: "https://epaper.bhaskar.com/" },
  { id: "dainik-jagran", name: "Dainik Jagran", language: "Hindi", epaperUrl: "https://epaper.jagran.com/epaper/" },
] as const;

type Article = { id: string; title: string; url: string; imageUrl: string | null; publishedAt: string | null; publisherName: string; publisherUrl: string; category: string };
type EditionPayload = { publisher?: string; articles?: Article[]; fetchedAt?: string; error?: string; attribution?: string };

export default function NewspaperEdition() {
  const [publisherId, setPublisherId] = useState<(typeof publishers)[number]["id"] | "all">("all");
  const [articles, setArticles] = useState<Article[]>([]);
  const [publisherName, setPublisherName] = useState("All 7 newspapers");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");
  const [openedStory, setOpenedStory] = useState("");

  useEffect(() => {
    const requestedPublisher = new URLSearchParams(window.location.search).get("publisher");
    if (requestedPublisher && publishers.some(item => item.id === requestedPublisher)) {
      setPublisherId(requestedPublisher as (typeof publishers)[number]["id"]);
    }
  }, []);

  async function loadEdition() {
    const currentSelection = publishers.find(item => item.id === publisherId);
    const endpointLanguage = currentSelection?.language === "Hindi" ? "hi" : "en";
    const cacheKey = `worldbrief:newspaper:${publisherId}:${endpointLanguage}`;
    setPublisherName(publisherId === "all" ? "All 7 newspapers" : currentSelection?.name || "Selected publication");
    setError("");

    // Paint the last successful edition immediately; refresh it in the background.
    let hasCachedEdition = false;
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as EditionPayload;
        if (Array.isArray(parsed.articles) && parsed.articles.length) {
          hasCachedEdition = true;
          setArticles(parsed.articles);
          setUpdated(parsed.fetchedAt || "");
        }
      }
    } catch {
      // Ignore unavailable or malformed browser cache and request a fresh edition.
    }
    setLoading(!hasCachedEdition);

    try {
      const response = await fetch(
        `/api/public/newspaper-publisher?publisher=${publisherId}&language=${endpointLanguage}`,
        { cache: "no-store" }
      );
      const payload = await response.json() as EditionPayload;
      if (!response.ok) throw new Error(payload.error || "This edition is temporarily unavailable.");

      const loaded = payload.articles || [];
      if (loaded.length) {
        setArticles(loaded);
        setUpdated(payload.fetchedAt || new Date().toISOString());
        try {
          window.localStorage.setItem(cacheKey, JSON.stringify({
            articles: loaded,
            publisher: payload.publisher,
            fetchedAt: payload.fetchedAt || new Date().toISOString(),
          }));
        } catch {
          // Storage can be disabled or full; live results still render normally.
        }
      } else if (!hasCachedEdition) {
        setArticles([]);
        setError(
          publisherId === "all"
            ? "No recent headlines were found across these publishers. Try refreshing shortly."
            : `No recent ${currentSelection?.language.toLowerCase() || ""} headlines were found for this publisher. Try refreshing shortly.`
        );
      }
      setPublisherName(publisherId === "all" ? "All 7 newspapers" : payload.publisher || (currentSelection?.name ?? "Selected publication"));
    } catch (cause) {
      if (!hasCachedEdition) {
        setArticles([]);
        setError(cause instanceof Error ? cause.message : "Could not load this edition.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadEdition(); }, [publisherId]);

  const selected = publishers.find(item => item.id === publisherId);

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        <header className="border-b-2 border-[#171717] pb-6">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">WorldBrief · Publisher editions</p>
          <div className="mt-3 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div><h1 className="font-serif text-5xl tracking-[-.05em] sm:text-6xl">Newspaper Edition</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-[#77736d]">A curated front page of the latest available publisher headlines. Open any story to continue reading on its original newspaper website.</p></div>
            <Link href="/newspaper" className="text-sm font-semibold text-[#a3292e] underline underline-offset-4">Daily News & previous archive ↗</Link>
          </div>
        </header>

        <section className="mt-7 border-y border-[#d8d4cc] bg-[#eeece6] p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <label className="grid flex-1 gap-2 text-xs font-bold uppercase tracking-[.12em] text-[#625f59]">Select your newspaper
              <select value={publisherId} onChange={event => setPublisherId(event.target.value as typeof publisherId)} className="min-h-12 w-full border border-[#c9c4bb] bg-white px-3 text-base font-medium normal-case tracking-normal text-[#171717]">
                <option value="all">All 7 newspapers</option>
                {publishers.map(publisher => <option key={publisher.id} value={publisher.id}>{publisher.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => void loadEdition()} disabled={loading} className="min-h-12 border border-[#a3292e] bg-[#a3292e] px-6 text-sm font-bold text-white disabled:opacity-60">{loading ? "Building edition…" : "Refresh edition ↻"}</button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#77736d]"><span>{selected ? `${selected.language} edition` : "English + Hindi editions"} · Latest available headlines</span>{selected && <a href={selected.epaperUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#a3292e] underline underline-offset-4">Open official daily e-paper ↗</a>}<span>{updated ? `Checked ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(updated))}` : "Preparing today's edition"}</span></div>
        </section>

        {openedStory && <div role="status" aria-live="polite" className="mt-6 flex flex-col gap-2 border-l-4 border-[#a3292e] bg-[#f7e9e8] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#a3292e]">You selected this newspaper story</p><p className="mt-1 text-sm font-semibold text-[#171717]">{openedStory}</p><p className="mt-1 text-xs text-[#625f59]">The original publisher is opening in a new tab.</p></div><button type="button" onClick={() => setOpenedStory("")} className="self-start text-xs font-semibold text-[#a3292e] underline underline-offset-2">Dismiss</button></div>}
        <div className="mt-8 flex flex-col gap-3 border-b-2 border-[#171717] pb-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Selected publication</p><h2 className="mt-2 font-serif text-4xl sm:text-5xl">{publisherName}</h2><p className="mt-2 text-xs text-[#77736d]">WorldBrief headline selection · Original publisher attribution retained</p></div>{selected && <a href={selected.epaperUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center bg-[#a3292e] px-5 text-xs font-bold text-white">Read today's full e-paper ↗</a>}</div>

        {loading && articles.length === 0 ? <p className="py-20 text-center text-sm text-[#77736d]">Gathering the latest headlines from {selected?.name || "all seven newspapers"}…</p> : articles.length === 0 && error ? <div role="status" className="mt-7 border border-[#d8b8b8] bg-[#f7e9e8] p-5 text-sm text-[#842126]">{error}</div> : articles.length === 0 ? <p className="py-16 text-center text-sm text-[#77736d]">No stories available.</p> : (
          <div className="mt-7 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article, index) => (
              <article key={article.id} className={index === 0 ? "group overflow-hidden border-b-2 border-[#171717] pb-7 sm:col-span-2 lg:col-span-3" : "group border-b border-[#d8d4cc] pb-6"}>
                <a href={article.url} target="_blank" rel="noopener noreferrer" onClick={() => setOpenedStory(`${article.publisherName} — ${article.title}`)} className={index === 0 ? "grid gap-5 md:grid-cols-[1.35fr_1fr] md:items-center" : "block"}>
                  <div className={index === 0 ? "relative aspect-[16/9] overflow-hidden bg-[#ded9cf] md:aspect-[16/10]" : "relative aspect-[16/9] overflow-hidden bg-[#ded9cf]"}>
                    <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-br from-[#ded9cf] via-[#d5cfc3] to-[#b9b0a2] p-5">
                      <span className="font-serif text-4xl text-[#a3292e]/70">WB</span>
                      <span className="mt-1 text-[9px] font-bold uppercase tracking-[.2em] text-[#625f59]">{article.publisherName}</span>
                    </div>
                    {article.imageUrl && <img src={article.imageUrl} alt={article.title} loading={index === 0 ? "eager" : "lazy"} onError={event => { event.currentTarget.style.display = "none"; }} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]" />}
                  </div>
                  <div className={index === 0 ? "py-1 md:pr-5" : "pt-3"}>
                    <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{article.publisherName} <span className="text-[#aaa39a]">/</span> {article.category}</p>
                    <h3 className={index === 0 ? "mt-3 max-w-3xl font-serif text-3xl leading-[1.08] tracking-[-.035em] group-hover:text-[#8f252a] sm:text-5xl" : "mt-2 font-serif text-2xl leading-tight tracking-[-.02em] group-hover:text-[#8f252a]"}>{article.title}</h3>
                    <p className="mt-3 text-[10px] text-[#88837b]">{article.publishedAt ? new Date(article.publishedAt).toLocaleString("en-IN") : "Latest indexed report"} · <span className="font-semibold text-[#a3292e]">Read original report ↗</span></p>
                  </div>
                </a>
              </article>
            ))}
          </div>
        )}
        <footer className="mt-12 border-t border-[#d8d4cc] pt-5 text-xs leading-5 text-[#77736d]">Headlines are discovered through GDELT's public news index and linked to the publisher's own website. WorldBrief does not reproduce full newspaper articles or claim to be the publisher's official edition. Availability depends on indexing and each publisher's public pages.</footer>
      </div>
    </main>
  );
}
