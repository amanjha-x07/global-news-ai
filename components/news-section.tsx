"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Article = {
  id: string;
  title: string;
  summary: string | null;
  canonical_url: string;
  image_url: string | null;
  category: string | null;
  published_at: string | null;
  is_breaking: boolean;
  publishers: { name: string; website_url: string } | { name: string; website_url: string }[] | null;
};

type Profile = { country_code: string | null; preferred_language: string };

const label = (code: string, type: "region" | "language") =>
  new Intl.DisplayNames(["en"], { type }).of(code) || code.toUpperCase();

function publisherName(article: Article) {
  const publisher = Array.isArray(article.publishers) ? article.publishers[0] : article.publishers;
  return publisher?.name || "Publisher";
}

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function NewsSection({ mode }: { mode: "trending" | "newspaper" }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isPublicPreview, setIsPublicPreview] = useState(false);
  const [articles, setArticles] = useState<Article[]>([]);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editionDate, setEditionDate] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const supabase = getSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setIsPublicPreview(true);
        setProfile({ country_code: null, preferred_language: "en" });
        return;
      }
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("country_code,preferred_language")
        .eq("id", session.user.id)
        .maybeSingle();
      if (!active) return;
      if (profileError || !data?.country_code || !data?.preferred_language) {
        window.location.replace("/onboarding");
        return;
      }
      setIsPublicPreview(false);
      setProfile(data);
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!profile) return;
    const countryCode = profile.country_code;
    const preferredLanguage = profile.preferred_language;
    let active = true;
    async function loadArticles() {
      setLoading(true);
      setError("");
      const supabase = getSupabaseBrowserClient();
      const today = new Date().toLocaleDateString("en-CA");

      {
        const { data: { session } } = await supabase.auth.getSession();
        try {
          const tzOffset = -new Date().getTimezoneOffset();
          const archiveQuery = mode === "newspaper" ? `&date=${selectedDate}&tzOffset=${tzOffset}` : "";
          const endpoint = session?.access_token
            ? `/api/news${archiveQuery ? `?${archiveQuery.slice(1)}` : ""}`
            : `/api/public/news?language=${preferredLanguage}${archiveQuery}`;
          const response = await fetch(endpoint, {
            ...(session?.access_token ? { headers: { Authorization: `Bearer ${session.access_token}` } } : {}),
            cache: "no-store",
          });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Live news is temporarily unavailable.");
          const rows: Article[] = (payload.articles || []).map((item: {
            id: string; title: string; url: string; imageUrl: string | null;
            publishedAt: string | null; publisherName: string; publisherUrl: string | null;
            category: string | null;
          }): Article => ({
            id: item.id, title: item.title, summary: null, canonical_url: item.url,
            image_url: item.imageUrl, category: item.category, published_at: item.publishedAt,
            is_breaking: false,
            publishers: { name: item.publisherName, website_url: item.publisherUrl || "" },
          }));
          const filtered = rows;
          if (!active) return;
          setArticles(filtered);
          setEditionDate(selectedDate);
          if (filtered.length === 0) setError(mode === "newspaper"
            ? "No reports were returned for this edition date. Try another date within the searchable archive."
            : "The live news provider returned no stories. Please try again later.");
          setLoading(false);
          return;
        } catch (providerError) {
          if (!active) return;
          setError(providerError instanceof Error ? providerError.message : "Live news is temporarily unavailable.");
          setArticles([]);
          setLoading(false);
          return;
        }
      }

      const start = new Date(selectedDate + "T00:00:00.000Z");
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      let archiveQuery = supabase
        .from("news_articles")
        .select("id,title,summary,canonical_url,image_url,category,published_at,is_breaking,publishers(name,website_url)")
        .eq("language_code", preferredLanguage)
        .gte("published_at", start.toISOString())
        .lt("published_at", end.toISOString())
        .order("published_at", { ascending: false })
        .limit(60);
      archiveQuery = countryCode
        ? archiveQuery.or(`country_code.eq.${countryCode},country_code.is.null`)
        : archiveQuery.is("country_code", null);
      const result = await archiveQuery;
      if (!active) return;
      if (result.error) setError("Archived news could not be loaded right now. Please try again later.");
      else {
        const rows = (result.data || []) as unknown as Article[];
        setArticles(rows);
        setEditionDate(selectedDate);
        if (rows.length === 0) setError("No archived reports are stored for this date yet.");
      }
      setLoading(false);
    }
    void loadArticles();
    return () => { active = false; };
  }, [profile, mode, selectedDate]);

  const grouped = useMemo(() => articles.reduce<Record<string, Article[]>>((groups, article) => {
    const key = article.category?.trim() || "Top Stories";
    (groups[key] ||= []).push(article);
    return groups;
  }, {}), [articles]);

  const country = profile?.country_code ? label(profile.country_code, "region") : "Global edition";
  const language = profile ? label(profile.preferred_language, "language") : "your language";

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="mb-8 border-b-2 border-[#171717] pb-5">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">WorldBrief · {mode === "trending" ? "Live desk" : "Daily edition"}</p>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-serif text-5xl tracking-[-.05em] sm:text-6xl">{mode === "trending" ? "Trending Now" : "Today’s Newspaper"}</h1>
              <p className="mt-3 text-sm text-[#77736d]">{isPublicPreview ? "Public preview · " : `${country} · `}{language}</p>
            </div>
            {mode === "newspaper" && <label className="grid gap-2 text-xs font-semibold text-[#55534f]">Choose edition date<input aria-label="Choose newspaper date" type="date" value={selectedDate} max={new Date().toISOString().slice(0, 10)} onChange={event => setSelectedDate(event.target.value)} className="min-h-11 border border-[#c9c4bb] bg-white px-3 text-sm text-[#171717]" /></label>}
          </div>
          {mode === "newspaper" && <p className="mt-3 text-xs text-[#77736d]">Browse today’s edition or select an earlier date. Past editions appear when archived reports are available.</p>}
          {mode === "trending" && <p className="mt-3 text-xs text-[#77736d]">Latest coverage, ordered by publication time. This is not yet an engagement-ranked popularity chart.</p> }
        </div>

        {isPublicPreview && <div className="mb-6 flex flex-col gap-2 border border-[#d8d4cc] bg-[#eeece6] p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-[#55534f]">You’re exploring WorldBrief as a visitor. Sign in only when you want a personalised feed, saved stories or learning progress.</p><Link href="/login" className="shrink-0 text-sm font-bold text-[#a3292e] underline underline-offset-4">Create free account ↗</Link></div>}
        <div className="mb-7 flex flex-wrap gap-2 text-xs">
          <Link href="/trending" className={`border px-4 py-2.5 ${mode === "trending" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>Trending Now</Link>
          <Link href="/newspaper" className={`border px-4 py-2.5 ${mode === "newspaper" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>Today’s Newspaper & Archive</Link>
        </div>

        {loading ? <p className="py-16 text-center text-sm text-[#77736d]">Loading your {mode === "trending" ? "trending stories" : "newspaper edition"}…</p> :
          error ? <div role="alert" className="border border-[#d8b8b8] bg-[#f7e9e8] p-5 text-sm text-[#842126]">{error}</div> :
          articles.length === 0 ? <div className="border-y border-[#d8d4cc] py-16 text-center"><p className="font-serif text-3xl">No edition available yet.</p><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#77736d]">There are no reports available in {language}{mode === "newspaper" ? ` for ${editionDate}` : ""}. Live headlines load from the connected provider; older editions require archived reports.</p><Link href="/language-region" className="mt-6 inline-flex border-b border-[#a3292e] pb-1 text-sm font-semibold text-[#a3292e]">Review language & region ↗</Link></div> :
          mode === "trending" ? <div className="grid gap-8 lg:grid-cols-[1fr_300px]"><div className="divide-y divide-[#d8d4cc]">{articles.map((article, index) => <article key={article.id} className="grid gap-4 py-6 sm:grid-cols-[220px_1fr]">{article.image_url ? <img src={article.image_url} alt={`Publisher preview for ${article.title}`} loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/10] w-full bg-[#e5e1d9] object-cover" /> : <div aria-label="Story image unavailable" className="flex aspect-[16/10] w-full items-end bg-[linear-gradient(135deg,#292725,#77736d)] p-4 text-xs font-bold uppercase tracking-[.18em] text-white">WorldBrief · Story preview</div>}<div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{article.is_breaking ? "Breaking" : article.category || "Latest"} · {publisherName(article)}</p><h2 className="mt-2 font-serif text-2xl leading-tight">{article.title}</h2>{article.summary && <p className="mt-2 text-sm leading-6 text-[#625f59]">{article.summary}</p>}<p className="mt-3 text-[11px] text-[#88837b]">{formatDate(article.published_at)}</p><a href={article.canonical_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-xs font-bold text-[#a3292e] underline underline-offset-4">Read original report ↗</a></div></article>)}</div><aside className="h-fit bg-[#eeece6] p-5"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">Latest in your edition</p>{articles.slice(0, 8).map(article => <a key={article.id} href={article.canonical_url} target="_blank" rel="noreferrer" className="block border-b border-[#d5d1c9] py-3 text-sm font-medium leading-5 hover:text-[#a3292e]">{article.title}</a>)}</aside></div> :
          <div className="space-y-10"><div className="bg-[#f3e5df] px-5 py-7 sm:px-8"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Front Page · {editionDate}</p><h2 className="mt-2 font-serif text-4xl">The Daily Brief</h2>{articles.slice(0, 2).map(article => <article key={article.id} className="mt-6 grid gap-4 border-t border-[#d8bdb4] pt-5 sm:grid-cols-[minmax(0,1fr)_220px]">{article.image_url ? <img src={article.image_url} alt={`Publisher preview for ${article.title}`} loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/10] w-full bg-[#e5e1d9] object-cover sm:order-2" /> : <div className="flex aspect-[16/10] w-full items-end bg-[linear-gradient(135deg,#292725,#77736d)] p-4 text-xs font-bold uppercase tracking-[.18em] text-white sm:order-2">WorldBrief · Story preview</div>}<div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{article.category || "Top story"} · {publisherName(article)}</p><h3 className="mt-2 font-serif text-3xl leading-tight">{article.title}</h3>{article.summary && <p className="mt-3 text-sm leading-6 text-[#625f59]">{article.summary}</p>}<a href={article.canonical_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-xs font-bold text-[#a3292e] underline underline-offset-4">Read original report ↗</a></div></article>)}</div>{Object.entries(grouped).map(([category, rows]) => <section key={category}><div className="mb-4 border-b-2 border-[#171717] pb-2"><h2 className="font-serif text-3xl">{category}</h2></div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{rows.map(article => <article key={article.id} className="border-b border-[#d8d4cc] pb-5">{article.image_url ? <img src={article.image_url} alt={`Publisher preview for ${article.title}`} loading="lazy" referrerPolicy="no-referrer" className="mb-3 aspect-[16/9] w-full bg-[#e5e1d9] object-cover" /> : <div className="mb-3 flex aspect-[16/9] w-full items-end bg-[linear-gradient(135deg,#292725,#77736d)] p-4 text-xs font-bold uppercase tracking-[.18em] text-white">WorldBrief · Story preview</div>}<p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#a3292e]">{publisherName(article)} · {formatDate(article.published_at)}</p><h3 className="mt-2 font-serif text-2xl leading-tight">{article.title}</h3>{article.summary && <p className="mt-2 text-sm leading-6 text-[#625f59]">{article.summary}</p>}<a href={article.canonical_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-xs font-bold text-[#a3292e] underline underline-offset-4">Read original report ↗</a></article>)}</div></section>)}</div>}
      </div>
      <footer className="border-t border-[#d8d4cc] px-5 py-7 text-center text-xs text-[#77736d]"><p>WorldBrief · The world is moving. Stay informed.</p><p className="mt-2">Headline metadata via <a href="https://www.gdeltproject.org/" target="_blank" rel="noreferrer" className="underline underline-offset-2">GDELT Project</a>. Original reporting and media remain with their respective publishers.</p></footer>
    </main>
  );
}
