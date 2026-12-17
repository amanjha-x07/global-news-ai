"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Article = {
  id: string;
  title: string;
  canonical_url: string;
  image_url: string | null;
  category: string | null;
  published_at: string | null;
  is_breaking: boolean;
  publishers: { name: string; website_url: string } | { name: string; website_url: string }[] | null;
};
type Profile = { country_code: string | null; preferred_language: string; interests: string[]; display_name: string | null };

function publisherName(article: Article) {
  const publisher = Array.isArray(article.publishers) ? article.publishers[0] : article.publishers;
  return publisher?.name || "Original publisher";
}
function formatDate(value: string | null, language: string) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    dateStyle: "medium", timeStyle: "short",
  }).format(date);
}

function matchesInterest(article: Article, interests: string[]) {
  const haystack = (article.title + " " + (article.category || "")).toLocaleLowerCase();
  return interests.some((interest) => {
    const topic = interest.trim().toLocaleLowerCase();
    if (!topic) return false;
    if (haystack.includes(topic)) return true;
    const words = topic.split(/\s+/).filter((word) => word.length > 2);
    return words.length > 0 && words.every((word) => haystack.includes(word));
  });
}
function NewsImage({ article, className = "" }: { article: Article; className?: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => { setImageFailed(false); }, [article.image_url]);
  if (article.image_url && !imageFailed) {
    return <img src={article.image_url} alt={article.title} loading="lazy" onError={() => setImageFailed(true)} className={`block w-full bg-[#e5e1d9] object-cover ${className}`} />;
  }
  return (
    <div className={`flex w-full flex-col justify-between bg-[linear-gradient(135deg,#252525,#6d6258)] p-4 text-white ${className}`}>
      <span className="text-[10px] font-bold uppercase tracking-[.2em] text-white/65">WorldBrief · {article.category || "Top Stories"}</span>
      <span className="font-serif text-xl leading-tight">The story behind the headline.</span>
    </div>
  );
}

export default function NewsSection({ mode, showFutureFeatures = false }: { mode: "trending" | "newspaper"; showFutureFeatures?: boolean }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [publicLanguage, setPublicLanguage] = useState<"en" | "hi">("en");
  const [isPublicPreview, setIsPublicPreview] = useState(false);
  const [articles, setArticles] = useState<Article[]>([]);
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editionDate, setEditionDate] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session) {
          if (active) {
            setIsPublicPreview(true);
            setProfile({ country_code: null, preferred_language: "en", interests: [], display_name: null });
          }
          return;
        }
        const { data, error: profileError } = await supabase
          .from("profiles").select("country_code,preferred_language,interests,display_name").eq("id", session.user.id).maybeSingle();
        if (!active) return;
        if (profileError || !data?.country_code || !data?.preferred_language) {
          window.location.replace("/onboarding");
          return;
        }
        setIsPublicPreview(false);
        setProfile({ ...data, interests: Array.isArray(data.interests) ? data.interests : [], display_name: data.display_name || null });
      } catch {
        if (!active) return;
        setError("We could not check your session. Refresh the page or try again.");
        setLoading(false);
      }
    }
    void loadProfile();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!profile) return;
    const preferredLanguage = isPublicPreview ? publicLanguage : profile.preferred_language;
    let active = true;
    const cacheKey = `worldbrief:news:${mode}:${preferredLanguage}:${mode === "newspaper" ? selectedDate : "latest"}`;
    let hasCachedEdition = false;
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as { articles?: Article[]; savedAt?: string };
        if (Array.isArray(parsed.articles) && parsed.articles.length > 0) {
          hasCachedEdition = true;
          setArticles(parsed.articles);
          setLastUpdated(parsed.savedAt || null);
          setLoading(false);
        }
      }
    } catch {
      // Ignore an unavailable or invalid local cache and load from the server.
    }

    async function loadArticles() {
      if (!hasCachedEdition) setLoading(true);
      setError("");
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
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
        if (!response.ok) throw new Error(payload.error || "News is temporarily unavailable.");
        const rows: Article[] = (payload.articles || []).map((item: {
          id: string; title: string; url: string; imageUrl: string | null;
          publishedAt: string | null; publisherName: string; publisherUrl: string | null;
          category: string | null;
        }): Article => ({
          id: item.id || item.url,
          title: item.title,
          canonical_url: item.url,
          image_url: item.imageUrl,
          category: item.category || "Top Stories",
          published_at: item.publishedAt,
          is_breaking: false,
          publishers: { name: item.publisherName || "Original publisher", website_url: item.publisherUrl || "" },
        }));
        if (!active) return;
        if (rows.length > 0) {
          setArticles(rows);
          const savedAt = typeof payload.fetchedAt === "string" ? payload.fetchedAt : new Date().toISOString();
          setLastUpdated(savedAt);
          try { window.localStorage.setItem(cacheKey, JSON.stringify({ articles: rows, savedAt })); } catch { /* Storage may be full or disabled. */ }
          hasCachedEdition = true;
        }
        setEditionDate(selectedDate);
        if (rows.length === 0) setError(mode === "newspaper"
          ? "No stories were found for this date. Try another date within the available archive."
          : "No new reports were returned. Showing the latest saved edition when available.");
      } catch (cause) {
        if (!active) return;
        const message = cause instanceof Error ? cause.message : "News is temporarily unavailable.";
        if (hasCachedEdition) {
          setError("Updates are temporarily delayed. Showing your last saved headlines.");
        } else {
          setError(message);
          setArticles([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadArticles();
    const refreshInterval = window.setInterval(() => { void loadArticles(); }, 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(refreshInterval); };
  }, [profile, mode, selectedDate, isPublicPreview, publicLanguage]);

  const grouped = useMemo(() => articles.filter(article => article.id !== articles[0]?.id).reduce<Record<string, Article[]>>((groups, article) => {
    const key = article.category?.trim() || "Top Stories";
    (groups[key] ||= []).push(article);
    return groups;
  }, {}), [articles]);

  const today = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  })();
  const lead = articles[0];
  const sideStories = articles.slice(1, 6);
  const moreStories = articles.slice(6);
  const language = isPublicPreview ? publicLanguage : profile?.preferred_language || "en";
  const personalisedArticles = useMemo(
    () => profile ? articles.filter((article) => matchesInterest(article, profile.interests)).slice(0, 4) : [],
    [articles, profile],
  );
  const greeting = new Intl.DateTimeFormat("en", { hour: "numeric", hour12: false }).format(new Date());
  const greetingLabel = Number(greeting) < 12 ? "Good morning" : Number(greeting) < 17 ? "Good afternoon" : "Good evening";

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <SiteHeader />
      {!isPublicPreview && mode === "trending" && profile && (
        <section className="relative overflow-hidden border-b border-[#26384a] bg-[#101a26] text-white">
          <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
            <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.24em] text-[#e8b86d]">WORLDBRIEF / YOUR PERSONAL COMMAND CENTER</p>
                <p className="mt-3 text-xs font-bold uppercase tracking-[.12em] text-[#aebdca]">{greetingLabel}{profile.display_name ? `, ${profile.display_name}` : ""}</p>
                <h1 className="mt-2 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-.04em] sm:text-6xl">Your briefing.<br/><span className="text-[#e8b86d]">Your world.</span></h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-[#c0cbd5]">A personal space for the subjects you follow, the stories you save and the perspectives you want to explore.</p>
              </div>
              <div className="flex flex-wrap gap-2 lg:justify-end">
                <Link href="/profile" className="rounded-full border border-[#536273] bg-[#1b2a39] px-4 py-2.5 text-xs font-bold text-white hover:border-[#e8b86d]">My profile ↗</Link>
                <Link href="/preferences" className="rounded-full bg-[#e8b86d] px-4 py-2.5 text-xs font-bold text-[#101a26] hover:bg-[#f2cc8c]">Personalise edition ↗</Link>
              </div>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              <a href="#for-you" className="group rounded-2xl bg-[#171717] p-5 text-[#f7f5f0] transition hover:-translate-y-0.5">
                <span className="text-[10px] font-bold uppercase tracking-[.18em] text-[#e8b86d]">01 / PERSONAL FEED</span>
                <span className="mt-3 block font-serif text-3xl">For You <span className="text-[#d98b8e]">↗</span></span>
                <span className="mt-2 block text-xs leading-5 text-white/65">Your followed subjects and reading interests.</span>
              </a>
              <a href="#my-region" className="group rounded-2xl border border-[#d2cdc4] bg-[#f7f5f0] p-5 transition hover:-translate-y-0.5 hover:border-[#a3292e]">
                <span className="text-[10px] font-bold uppercase tracking-[.18em] text-[#e8b86d]">02 / YOUR EDITION</span>
                <span className="mt-3 block font-serif text-3xl">My Region <span className="text-[#a3292e]">↗</span></span>
                <span className="mt-2 block text-xs leading-5 text-[#77736d]">{profile.country_code || "Choose your country"} · {language === "hi" ? "हिन्दी" : "English"} edition</span>
              </a>
              <a href="#discover" className="group rounded-2xl border border-[#d2cdc4] bg-[#f7f5f0] p-5 transition hover:-translate-y-0.5 hover:border-[#a3292e]">
                <span className="text-[10px] font-bold uppercase tracking-[.18em] text-[#e8b86d]">03 / THE NEWSROOM</span>
                <span className="mt-3 block font-serif text-3xl">Discover <span className="text-[#a3292e]">↗</span></span>
                <span className="mt-2 block text-xs leading-5 text-[#77736d]">Explore the latest available reports from across the world.</span>
              </a>
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
              <section id="for-you" className="scroll-mt-28 rounded-2xl border border-[#d8d4cc] bg-[#f7f5f0] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#a3292e]">YOUR READING INTERESTS</p>
                    <h2 className="mt-1 font-serif text-3xl">What matters to you.</h2>
                  </div>
                  <Link href="/preferences" className="text-xs font-bold text-[#a3292e] underline underline-offset-4">Edit interests ↗</Link>
                </div>
                {profile.interests.length ? (
                  <div className="mt-4 flex flex-wrap gap-2">{profile.interests.slice(0,14).map(topic => <span key={topic} className="rounded-full border border-[#d8d4cc] bg-[#eeece6] px-3 py-2 text-xs font-semibold text-[#55534f]">{topic}</span>)}{profile.interests.length>14 && <span className="px-2 py-2 text-xs text-[#77736d]">+{profile.interests.length-14} more</span>}</div>
                ) : <p className="mt-4 rounded-xl bg-[#eeece6] p-4 text-sm leading-6 text-[#77736d]">Your personal edition is ready to set up. Choose the subjects you want WorldBrief to follow.</p>}
                <div className="mt-5 border-t border-[#e2ded6] pt-4">
                  <div className="flex items-center justify-between gap-3"><h3 className="font-serif text-2xl">Picked for your interests</h3><span className="text-[10px] font-bold uppercase tracking-wider text-[#a3292e]">{personalisedArticles.length} matches</span></div>
                  {personalisedArticles.length ? <div className="mt-3 divide-y divide-[#e2ded6]">{personalisedArticles.map((article) => <a key={article.id} href={article.canonical_url} target="_blank" rel="noreferrer" className="grid gap-3 py-3 sm:grid-cols-[88px_1fr]"><NewsImage article={article} className="aspect-[4/3] rounded-lg" /><span><span className="text-[9px] font-bold uppercase tracking-wider text-[#a3292e]">{article.category || "Latest"} · {publisherName(article)}</span><span className="mt-1 block font-serif text-lg leading-snug hover:text-[#a3292e]">{article.title}</span><span className="mt-1 block text-[10px] text-[#77736d]">{formatDate(article.published_at, language)}</span></span></a>)}</div> : <p className="mt-3 rounded-xl bg-[#eeece6] p-4 text-xs leading-5 text-[#77736d]">No exact topic matches were found in the latest available headlines. Your interests are saved; this preview uses headline and category matching, not AI ranking yet.</p>}
                </div>
              </section>
              <section id="my-region" className="scroll-mt-28 rounded-2xl bg-[#ded9cf] p-5 sm:p-6">
                <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#a3292e]">YOUR LANGUAGE & REGION</p>
                <h2 className="mt-1 font-serif text-3xl">A closer view.</h2>
                <p className="mt-3 text-sm font-semibold text-[#35332f]">{profile.country_code || "Country not set"} <span className="px-1 text-[#a3292e]">·</span> {language === "hi" ? "हिन्दी" : "English"}</p>
                <Link href="/language-region" className="mt-5 inline-flex rounded-full border border-[#bcb5a9] px-4 py-2.5 text-xs font-bold hover:border-[#a3292e]">Manage edition ↗</Link>
                <p className="mt-4 text-xs leading-5 text-[#77736d]">Choose your preferred language and country for your edition.</p>
              </section>
            </div>

            <div className="mt-7">
              <div className="flex items-end justify-between gap-3">
                <div><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#a3292e]">BEYOND THE HEADLINES</p><h2 className="mt-1 font-serif text-3xl">Your WorldBrief toolkit.</h2></div>
                <span className="hidden text-[10px] font-semibold uppercase tracking-[.15em] text-[#77736d] sm:block">Personal workspace</span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Link href="/profile" className="rounded-xl border border-[#d8d4cc] bg-[#f7f5f0] p-4 transition hover:border-[#a3292e]">
                  <span className="text-xl">◉</span><h3 className="mt-3 font-serif text-xl">My Profile</h3><p className="mt-1 text-xs leading-5 text-[#77736d]">Your account and personal details.</p>
                </Link>
                <Link href="/preferences" className="rounded-xl border border-[#d8d4cc] bg-[#f7f5f0] p-4 transition hover:border-[#a3292e]">
                  <span className="text-xl">◎</span><h3 className="mt-3 font-serif text-xl">Interests</h3><p className="mt-1 text-xs leading-5 text-[#77736d]">Shape the subjects in your edition.</p>
                </Link>
                <div className="rounded-xl border border-[#d8d4cc] bg-[#f7f5f0] p-4">
                  <span className="text-xl">◷</span><h3 className="mt-3 font-serif text-xl">BriefCast</h3><p className="mt-1 text-xs leading-5 text-[#77736d]">Daily audio briefing · coming next.</p><span className="mt-3 inline-block rounded-full bg-[#eeece6] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[#77736d]">In development</span>
                </div>
                <div className="rounded-xl border border-[#d8d4cc] bg-[#f7f5f0] p-4">
                  <span className="text-xl">✳</span><h3 className="mt-3 font-serif text-xl">Daily Quiz</h3><p className="mt-1 text-xs leading-5 text-[#77736d]">Current affairs and knowledge challenges · coming next.</p><span className="mt-3 inline-block rounded-full bg-[#eeece6] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[#77736d]">In development</span>
                </div>
                <div className="rounded-xl border border-[#d8d4cc] bg-[#f7f5f0] p-4">
                  <span className="text-xl">⌕</span><h3 className="mt-3 font-serif text-xl">StoryLens</h3><p className="mt-1 text-xs leading-5 text-[#77736d]">Context, evidence and multiple perspectives · coming next.</p><span className="mt-3 inline-block rounded-full bg-[#eeece6] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[#77736d]">In development</span>
                </div>
                <div className="rounded-xl border border-[#d8d4cc] bg-[#f7f5f0] p-4">
                  <span className="text-xl">▤</span><h3 className="mt-3 font-serif text-xl">Student Hub</h3><p className="mt-1 text-xs leading-5 text-[#77736d]">Campus, education and technology updates · coming next.</p><span className="mt-3 inline-block rounded-full bg-[#eeece6] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[#77736d]">In development</span>
                </div>
                <Link href="/newspaper" className="rounded-xl border border-[#d8d4cc] bg-[#f7f5f0] p-4 transition hover:border-[#a3292e]">
                  <span className="text-xl">▥</span><h3 className="mt-3 font-serif text-xl">Daily Edition</h3><p className="mt-1 text-xs leading-5 text-[#77736d]">Browse the newspaper archive.</p>
                </Link>
                <Link href="/trending" className="rounded-xl border border-[#d8d4cc] bg-[#f7f5f0] p-4 transition hover:border-[#a3292e]">
                  <span className="text-xl">↗</span><h3 className="mt-3 font-serif text-xl">Explore News</h3><p className="mt-1 text-xs leading-5 text-[#77736d]">Open the latest news desk.</p>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}
      <div id="discover" className={`mx-auto max-w-7xl scroll-mt-28 px-5 py-7 sm:px-8 sm:py-10 ${!isPublicPreview && mode === "trending" ? "border-t-4 border-[#e8b86d] bg-[#f0eee8]" : ""}`}>
        <header className="mb-7 border-b-2 border-[#171717] pb-5">
          <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">WorldBrief · {mode === "trending" ? (isPublicPreview ? "Open news desk" : "YOUR PERSONAL NEWSROOM / DISCOVER") : "Daily edition"}</p>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="font-serif text-5xl tracking-[-.05em] sm:text-6xl">{mode === "trending" ? (isPublicPreview ? "Top Stories" : "Explore beyond your feed") : "The Daily Edition"}</h1>
              <p className="mt-2 text-sm text-[#77736d]">{isPublicPreview ? "Open edition · " : "The wider world, beyond your personal feed · "}{language === "hi" ? "हिन्दी" : "English"} · Updated from available publisher metadata</p>
            </div>
            {mode === "newspaper" && <label className="grid gap-2 text-xs font-semibold text-[#55534f]">Choose edition date<input aria-label="Choose newspaper date" type="date" value={selectedDate} max={today} onChange={event => setSelectedDate(event.target.value)} className="min-h-11 border border-[#c9c4bb] bg-white px-3 text-sm text-[#171717]" /></label>}
          </div>
          {mode === "newspaper" && <p className="mt-3 max-w-3xl text-xs leading-5 text-[#77736d]">Select a previous date to search the available historical news and stored editions. The archive grows only when daily ingestion succeeds.</p>}
          {mode === "trending" && <p className="mt-3 max-w-3xl text-xs leading-5 text-[#77736d]">A curated front-page layout of the latest available reports, with original publisher links. Popularity ranking will be shown only when reader engagement data is available.</p>}
        </header>

        {isPublicPreview && <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Choose news language"><span className="mr-2 text-xs font-semibold text-[#625f59]">Edition language</span><button type="button" onClick={() => setPublicLanguage("en")} aria-pressed={publicLanguage === "en"} className={`min-h-10 border px-4 text-xs font-semibold ${publicLanguage === "en" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>English</button><button type="button" onClick={() => setPublicLanguage("hi")} aria-pressed={publicLanguage === "hi"} className={`min-h-10 border px-4 text-xs font-semibold ${publicLanguage === "hi" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>हिन्दी</button></div>}
        {isPublicPreview && <div className="mb-6 flex flex-col gap-2 border border-[#d8d4cc] bg-[#eeece6] p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-[#55534f]">You are exploring the public edition. Sign in when you want a personalised feed, saved stories or learning progress.</p><Link href="/login" className="shrink-0 text-sm font-bold text-[#a3292e] underline underline-offset-4">Create free account ↗</Link></div>}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#77736d]">
          <span>{lastUpdated ? `Last edition checked: ${formatDate(lastUpdated, language)}` : "Checking for the latest available reports…"}</span>
          <span>News desk refreshes every 5 minutes</span>
        </div>
        <nav aria-label="News sections" className="mb-7 flex flex-wrap gap-2 text-xs">
          <Link href="/trending" className={`border px-4 py-2.5 ${mode === "trending" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>Top Stories</Link>
          <Link href="/newspaper" className={`border px-4 py-2.5 ${mode === "newspaper" ? "border-[#a3292e] bg-[#a3292e] text-white" : "border-[#c9c4bb] text-[#55534f]"}`}>Newspaper & Archive</Link>
        </nav>

        {error && lead && <p role="status" className="mb-5 border border-[#dedbd4] bg-[#eeece6] px-4 py-3 text-xs text-[#625f59]">{error}</p>}
        {loading ? <p className="py-16 text-center text-sm text-[#77736d]">Loading the news desk…</p> :
          error && !lead ? <div role="alert" className="border border-[#d8b8b8] bg-[#f7e9e8] p-5 text-sm text-[#842126]">{error}</div> :
          !lead ? <div className="border-y border-[#d8d4cc] py-16 text-center"><p className="font-serif text-3xl">No edition available yet.</p><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#77736d]">No reports are available in this language{mode === "newspaper" ? ` for ${editionDate}` : ""}. Try another date or language.</p><Link href="/language-region" className="mt-6 inline-flex border-b border-[#a3292e] pb-1 text-sm font-semibold text-[#a3292e]">Review language & region ↗</Link></div> :
          mode === "trending" ? (
            <div className="space-y-10">
              <section className="grid gap-6 border-b border-[#d8d4cc] pb-8 lg:grid-cols-[minmax(0,1.65fr)_minmax(280px,.85fr)]">
                <article className="min-w-0">
                  <a href={lead.canonical_url} target="_blank" rel="noreferrer" className="group block">
                    <NewsImage article={lead} className="aspect-[16/9]" />
                    <p className="mt-4 text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{lead.category || "Top Story"} · {publisherName(lead)}</p>
                    <h2 className="mt-2 max-w-4xl font-serif text-3xl leading-tight tracking-[-.025em] group-hover:text-[#8f252a] sm:text-4xl">{lead.title}</h2>
                    <p className="mt-3 text-xs text-[#77736d]">{formatDate(lead.published_at, language)} · Read original report ↗</p>
                  </a>
                </article>
                <aside className="border-t-4 border-[#a3292e] bg-[#eeece6] px-5 py-4">
                  <div className="mb-2 flex items-center justify-between"><h2 className="font-serif text-2xl">Latest updates</h2><span className="text-[9px] font-bold uppercase tracking-[.15em] text-[#a3292e]">Live desk</span></div>
                  {sideStories.map((article, index) => <a key={article.id} href={article.canonical_url} target="_blank" rel="noreferrer" className="grid grid-cols-[28px_1fr] gap-3 border-b border-[#d5d1c9] py-3 last:border-0"><span className="font-serif text-sm text-[#a3292e]">{String(index + 1).padStart(2, "0")}</span><span><span className="block text-[9px] font-bold uppercase tracking-[.13em] text-[#77736d]">{article.category} · {publisherName(article)}</span><span className="mt-1 block font-serif text-lg leading-snug hover:text-[#a3292e]">{article.title}</span><span className="mt-1 block text-[10px] text-[#8a857d]">{formatDate(article.published_at, language)}</span></span></a>)}
                </aside>
              </section>

              <section>
                <div className="mb-5 flex items-end justify-between border-b-2 border-[#171717] pb-2"><h2 className="font-serif text-3xl">More stories</h2><span className="text-[10px] uppercase tracking-[.14em] text-[#77736d]">{articles.length} reports</span></div>
                <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                  {moreStories.map(article => <article key={article.id} className="min-w-0">
                    <a href={article.canonical_url} target="_blank" rel="noreferrer" className="group block">
                      <NewsImage article={article} className="aspect-[16/9]" />
                      <p className="mt-3 text-[9px] font-bold uppercase tracking-[.14em] text-[#a3292e]">{article.category} · {publisherName(article)}</p>
                      <h3 className="mt-2 font-serif text-2xl leading-tight group-hover:text-[#8f252a]">{article.title}</h3>
                      <p className="mt-2 text-[10px] text-[#88837b]">{formatDate(article.published_at, language)}</p>
                    </a>
                  </article>)}
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-10">
              <section className="border-b-2 border-[#171717] pb-8">
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Front page · {editionDate}</p>
                <a href={lead.canonical_url} target="_blank" rel="noreferrer" className="group mt-4 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
                  <NewsImage article={lead} className="aspect-[16/9]" />
                  <div className="flex flex-col justify-center"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#a3292e]">{lead.category} · {publisherName(lead)}</p><h2 className="mt-3 font-serif text-3xl leading-tight tracking-[-.025em] group-hover:text-[#8f252a] sm:text-4xl">{lead.title}</h2><p className="mt-3 text-xs text-[#77736d]">{formatDate(lead.published_at, language)} · Read original report ↗</p></div>
                </a>
              </section>
              {Object.entries(grouped).map(([category, rows]) => <section key={category}>
                <div className="mb-4 flex items-end justify-between border-b-2 border-[#171717] pb-2"><h2 className="font-serif text-3xl">{category}</h2><span className="text-[10px] uppercase tracking-[.13em] text-[#a3292e]">{rows.length} stories</span></div>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {rows.map(article => <article key={article.id} className="min-w-0"><a href={article.canonical_url} target="_blank" rel="noreferrer" className="group block"><NewsImage article={article} className="aspect-[16/9]" /><p className="mt-3 text-[9px] font-bold uppercase tracking-[.14em] text-[#a3292e]">{publisherName(article)} · {formatDate(article.published_at, language)}</p><h3 className="mt-2 font-serif text-2xl leading-tight group-hover:text-[#8f252a]">{article.title}</h3></a></article>)}
                </div>
              </section>)}
            </div>
          )}
      </div>

      {showFutureFeatures && <section id="experiences" className="border-t border-[#d8d4cc] bg-[#eeece6]">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-14">
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Beyond the news desk</p>
          <h2 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">More ways to understand the world.</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#77736d]">These are planned WorldBrief experiences. They will appear here as each one becomes ready; they are not presented as live features yet.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["BriefCast","Daily audio briefings · one presenter or a two-host format"],
              ["Student Hub","Campus Brief, scholarships, education and student news"],
              ["ExamPrep","Country-specific exams, verified PYQs and current-affairs practice"],
              ["StoryLens","Background, evidence, timelines and multiple perspectives"],
              ["News Quiz","Current-affairs questions with explanations and sources"],
              ["Your WorldBrief","Personalised country, language and topic-based editions"],
            ].map(([name,description]) => <article key={name} className="border border-[#d8d4cc] bg-[#f7f5f0] p-5"><h3 className="font-serif text-2xl">{name}</h3><p className="mt-2 text-sm leading-6 text-[#77736d]">{description}</p><span className="mt-4 inline-block text-[9px] font-bold uppercase tracking-[.15em] text-[#a3292e]">Planned experience</span></article>)}
          </div>
        </div>
      </section>}
      <footer className="border-t border-[#d8d4cc] px-5 py-7 text-center text-xs text-[#77736d]"><p>WorldBrief · The world is moving. Stay informed.</p><p className="mt-2">Headline metadata via <a href="https://www.gdeltproject.org/" target="_blank" rel="noreferrer" className="underline underline-offset-2">GDELT Project</a>. Original reporting and media remain with their respective publishers.</p></footer>
    </main>
  );
}
