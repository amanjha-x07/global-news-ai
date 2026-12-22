"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import IntelligenceEnginePanel from "@/components/intelligence-engine-panel";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const COUNTRIES = [
  ["IN","India"],["US","United States"],["GB","United Kingdom"],["CA","Canada"],["AU","Australia"],
  ["PK","Pakistan"],["BD","Bangladesh"],["NP","Nepal"],["LK","Sri Lanka"],["AF","Afghanistan"],
  ["AE","United Arab Emirates"],["SA","Saudi Arabia"],["QA","Qatar"],["SG","Singapore"],["MY","Malaysia"],
  ["ID","Indonesia"],["JP","Japan"],["KR","South Korea"],["CN","China"],["HK","Hong Kong"],
  ["DE","Germany"],["FR","France"],["IT","Italy"],["ES","Spain"],["NL","Netherlands"],
  ["RU","Russia"],["UA","Ukraine"],["BR","Brazil"],["MX","Mexico"],["ZA","South Africa"],
  ["NG","Nigeria"],["KE","Kenya"],["EG","Egypt"],["TR","Türkiye"],["IL","Israel"],
  ["NZ","New Zealand"],["IE","Ireland"],["SE","Sweden"],["NO","Norway"],["CH","Switzerland"]
] as const;

type Article = { id:string; title:string; url:string; imageUrl:string|null; publishedAt:string|null; publisherName:string; publisherUrl:string|null; category:string|null; aiSummary?:string|null; aiGenerated?:boolean };
type NewsPayload = { articles?: Article[]; error?: string; message?: string; fetchedAt?: string; aiBriefs?: boolean; providers?: { gdelt?: boolean; googleNews?: boolean; pib?: boolean } };

function timeLabel(value:string|null) {
  if (!value) return "Recently indexed";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently indexed";
  return new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeStyle:"short"}).format(date);
}

export default function LiveUpdatesDesk() {
  const [country,setCountry] = useState("IN");
  const [language,setLanguage] = useState("en");
  const [articles,setArticles] = useState<Article[]>([]);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [lastUpdated,setLastUpdated] = useState("");
  const [isSignedIn,setIsSignedIn] = useState(false);
  const [authReady,setAuthReady] = useState(false);
  const [category,setCategory] = useState("all");

  useEffect(() => {
    let active = true;
    try {
      const savedCountry = window.localStorage.getItem("worldbrief:live-country");
      const savedLanguage = window.localStorage.getItem("worldbrief:live-language");
      if (savedCountry && COUNTRIES.some(item => item[0] === savedCountry)) setCountry(savedCountry);
      if (savedLanguage === "hi" || savedLanguage === "en") setLanguage(savedLanguage);
    } catch {}
    const supabase = getSupabaseBrowserClient();
    supabase.auth.getSession().then(async ({data:{session}}) => {
      if (!active) return;
      if (!session?.user) {
        setIsSignedIn(false);
        setCountry("IN");
        setAuthReady(true);
        return;
      }
      setIsSignedIn(true);
      const {data:profile} = await supabase.from("profiles").select("country_code,preferred_language").eq("id",session.user.id).maybeSingle();
      if (!active) return;
      const requestedCountry = new URLSearchParams(window.location.search).get("country")?.toUpperCase();
      if (requestedCountry && COUNTRIES.some(item => item[0] === requestedCountry)) setCountry(requestedCountry);
      else if (typeof profile?.country_code === "string" && COUNTRIES.some(item => item[0] === profile.country_code.toUpperCase())) setCountry(profile.country_code.toUpperCase());
      if (profile?.preferred_language === "hi" || profile?.preferred_language === "en") setLanguage(profile.preferred_language);
      setAuthReady(true);
    }).catch(() => { if (active) { setIsSignedIn(false); setAuthReady(true); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem("worldbrief:live-country",country);
      window.localStorage.setItem("worldbrief:live-language",language);
    } catch {}
  },[country,language]);

  const loadNews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      const tzOffset = -new Date().getTimezoneOffset();
      const endpoint = session?.access_token
        ? `/api/news?section=live%20updates&tzOffset=${tzOffset}&limit=30`
        : `/api/public/news?country=${encodeURIComponent(country)}&language=${encodeURIComponent(language)}&tzOffset=${tzOffset}`;
      const response = await fetch(endpoint,{
        ...(session?.access_token ? { headers: { Authorization: `Bearer ${session.access_token}` } } : {}),
        cache:"no-store"
      });
      const payload = await response.json() as NewsPayload;
      if (!response.ok) throw new Error(payload.error || "Live news is temporarily unavailable.");
      const rows = Array.isArray(payload.articles) ? payload.articles : [];
      setArticles(rows);
      setLastUpdated(payload.fetchedAt || new Date().toISOString());
      if (!rows.length) setError(payload.message || "No recent reports are available for this country right now. Please refresh shortly.");
    } catch(cause) {
      setArticles([]);
      setError(cause instanceof Error ? cause.message : "Could not load live updates.");
    } finally { setLoading(false); }
  },[country,language]);



  useEffect(() => {
    if (!authReady || (!isSignedIn && country !== "IN")) return;
    void loadNews();
    const refreshTimer = window.setInterval(() => { void loadNews(); }, 5 * 60 * 1000);
    return () => window.clearInterval(refreshTimer);
  }, [authReady, isSignedIn, country, language, loadNews]);

  const categories = useMemo(() => ["all",...Array.from(new Set(articles.map(a=>a.category || "Top Stories")))], [articles]);
  const visible = category === "all" ? articles : articles.filter(a=>(a.category || "Top Stories")===category);
  const selectedCountry = COUNTRIES.find(item=>item[0]===country)?.[1] || "Selected country";

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-5 py-7 sm:px-8 sm:py-10">
        <Link href="/" className="text-sm font-semibold text-[#a3292e]">← WorldBrief home</Link>
        <header className="mt-6 border-b-2 border-[#171717] pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">Developing stories · Country live desk</p>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#d8d4cc] bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-[#5f5a53]"><span className="h-2 w-2 rounded-full bg-[#a3292e]"/> Live news feed</span>
          </div>
          <h1 className="mt-3 font-serif text-4xl tracking-[-.045em] sm:text-6xl">Live Updates</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[#625f59] sm:text-base">A chronological stream of the latest reports from your selected country, with publisher attribution, source timestamps and original links.</p>
        </header>

        <section className="mt-6 grid gap-3 rounded-xl border border-[#dedbd4] bg-white p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end sm:p-5">
          <label className="grid gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-[#77736d]">Your country
            <select value={country} onChange={e=>{const next=e.target.value;if(!isSignedIn){window.location.assign("/login?next="+encodeURIComponent("/live?country="+next));return;}setCountry(next);setCategory("all");}} className="min-h-12 w-full rounded-lg border border-[#d8d4cc] bg-[#fbfaf7] px-3 text-sm font-semibold normal-case tracking-normal text-[#24221f]">
              {COUNTRIES.map(([code,name])=><option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-[#77736d]">Language
            <select value={language} onChange={e=>{if(!isSignedIn){window.location.assign("/login?next="+encodeURIComponent("/live"));return;}setLanguage(e.target.value);}} className="min-h-12 rounded-lg border border-[#d8d4cc] bg-[#fbfaf7] px-3 text-sm font-semibold normal-case tracking-normal text-[#24221f]"><option value="en">English</option><option value="hi">Hindi</option></select>
          </label>
          <button type="button" onClick={async()=>{try{const {data:{session}}=await getSupabaseBrowserClient().auth.getSession();if(!session?.user){window.location.assign(`/login?next=${encodeURIComponent("/live")}`);return;}setIsSignedIn(true);await loadNews();}catch{window.location.assign(`/login?next=${encodeURIComponent("/live")}`);}}} disabled={loading} className="min-h-12 rounded-lg bg-[#a3292e] px-5 text-xs font-bold text-white disabled:opacity-60">{loading ? "Updating…" : isSignedIn ? "Refresh updates ↻" : "Sign in to refresh ↗"}</button>
          <div className="text-[10px] text-[#77736d] sm:col-span-3">{isSignedIn ? "Personalised from your saved Language & Region settings. You can change the country anytime." : "Public preview · Latest available India headlines load automatically. Sign in to change country, language or refresh the live feed."} {lastUpdated && <span className="ml-1">Last checked {timeLabel(lastUpdated)}</span>}</div>
        </section>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#d8d4cc] pb-3">
          <div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Country desk</p><h2 className="mt-1 font-serif text-3xl sm:text-4xl">{selectedCountry} · Latest reports</h2></div>
          <span className="text-xs text-[#77736d]">{visible.length} stories · India public preview</span>
        </div>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {categories.map(item=><button key={item} onClick={()=>setCategory(item)} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ${category===item?"border-[#a3292e] bg-[#a3292e] text-white":"border-[#d8d4cc] bg-white text-[#625f59]"}`}>{item==="all"?"All updates":item}</button>)}
        </div>

        {loading && articles.length===0 ? <div className="py-20 text-center text-sm text-[#77736d]">Gathering the latest reports from {selectedCountry}…</div> :
          error && articles.length===0 ? <div role="alert" className="mt-6 border border-[#d8b8b8] bg-[#f7e9e8] p-5 text-sm text-[#842126]">{error}</div> :
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section className="min-w-0">
              <div className="space-y-4">
                {visible.map((article,index)=><article key={article.id} className="grid gap-4 overflow-hidden rounded-xl border border-[#dedbd4] bg-white p-3 shadow-[0_8px_25px_rgba(30,27,22,.035)] sm:grid-cols-[minmax(180px,34%)_minmax(0,1fr)] sm:p-4">
                  <a href={article.url} target="_blank" rel="noopener noreferrer" className="group relative block aspect-[16/10] overflow-hidden rounded-lg bg-[#e8e4dc]">
                    <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-br from-[#e9e5dd] via-[#d8d1c5] to-[#bdb3a5] p-4"><span className="font-serif text-4xl font-bold text-[#a3292e]/70">WB</span><span className="mt-1 text-[9px] font-bold uppercase tracking-[.2em] text-[#625f59]">{article.publisherName}</span></div><img src={article.imageUrl ? `/api/news/image?url=${encodeURIComponent(article.imageUrl)}&article=${encodeURIComponent(article.url)}` : `/api/news/image?article=${encodeURIComponent(article.url)}`} alt="" data-image-stage={article.imageUrl ? "proxy" : "article"} loading={index<3?"eager":"lazy"} decoding="async" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]" onError={e=>{const img=e.currentTarget;const stage=img.dataset.imageStage;if(stage==="proxy"&&article.imageUrl){img.dataset.imageStage="direct";img.src=article.imageUrl;}else if((stage==="direct"||stage==="proxy")&&article.url){img.dataset.imageStage="article";img.src=`/api/news/image?article=${encodeURIComponent(article.url)}`;}else if(stage==="article"&&article.url){img.dataset.imageStage="illustration";const params=new URLSearchParams({title:article.title.slice(0,240),category:article.category||"Top Stories",article:article.url});img.src=`/api/news/illustration?${params.toString()}`;}else{img.style.display="none";}}}/>
                  </a>
                  <div className="flex min-w-0 flex-col justify-center py-1">
                    <div className="flex flex-wrap items-center gap-2 text-[9px] font-bold uppercase tracking-[.13em] text-[#a3292e]"><span>{article.category || "News"}</span><span className="text-[#c4bdb2]">·</span><span>{article.publisherName}</span></div>
                    <a href={article.url} target="_blank" rel="noopener noreferrer" className="mt-2 break-words font-serif text-xl font-bold leading-snug tracking-[-.02em] hover:text-[#a3292e] sm:text-2xl [overflow-wrap:anywhere]">{article.title}</a>\n                    {article.aiSummary && <div className="mt-3 rounded-lg border-l-[3px] border-[#a3292e] bg-[#f7f5f0] px-3 py-2.5"><div className="mb-1 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.14em] text-[#a3292e]"><span>WorldBrief AI brief</span><span className="rounded bg-[#e9e1d9] px-1.5 py-0.5 text-[#625f59]">Source-linked</span></div><p className="text-xs leading-5 text-[#55514a]">{article.aiSummary}</p></div>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#88837b]"><span>{timeLabel(article.publishedAt)}</span><a href={article.url} target="_blank" rel="noopener noreferrer" className="font-bold text-[#a3292e]">Original report ↗</a></div>
                  </div>
                </article>)}
              </div>
            </section>
            <aside className="h-fit rounded-xl border border-[#dedbd4] bg-[#eeece6] p-5">
              <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#a3292e]">How to read this feed</p>
              <h3 className="mt-2 font-serif text-2xl">Clear sources. Clear timestamps.</h3>
              <ul className="mt-4 space-y-3 text-xs leading-5 text-[#625f59]"><li>• Stories are ordered by the timestamp supplied by the news index.</li><li>• Every report links to its original publisher.</li><li>• “Live” means a frequently refreshed news feed, not a verified minute-by-minute newsroom bulletin.</li><li>• AI briefs are generated from indexed headlines and metadata only; open the source for full context and verification.</li><li>• Developing or disputed labels are not added unless independently supported.</li></ul>
              <p className="mt-5 border-t border-[#d2cdc3] pt-4 text-[10px] leading-5 text-[#77736d]">News discovery: GDELT + Google News RSS fallback. AI briefs are generated with Gemini from source headlines; images appear when available in source metadata.</p>
            </aside>
          </div>}
        <footer className="mt-10 border-t border-[#d8d4cc] pt-5 text-xs text-[#77736d]">WorldBrief · The world is moving. Stay informed. · <Link href="/about" className="underline">About</Link></footer>
      </div>
    </main>
  );
}
