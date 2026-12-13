"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/site-header";

const sections = [
  { number: "01", name: "World Affairs", note: "Diplomacy, conflict, and global power" },
  { number: "02", name: "Business & Economy", note: "Markets, companies, and economic shifts" },
  { number: "03", name: "Technology & AI", note: "Innovation shaping what comes next" },
  { number: "04", name: "Politics", note: "Policy, leadership, and public decisions" },
  { number: "05", name: "Science & Research", note: "Discoveries, climate, and health research" },
  { number: "06", name: "Education", note: "Learning, exams, and opportunities" },
];

export default function Home() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [personalization, setPersonalization] = useState<{ country: string; language: string; interests: string[] } | null>(null);

  useEffect(() => {
    let active = true;
    const supabaseCheck = async () => {
      const { getSupabaseBrowserClient } = await import("@/lib/supabase/client");
      const supabase = getSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      if (!session) { router.replace("/login"); return; }
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("display_name,country_code,preferred_language,interests")
        .eq("id", session.user.id)
        .maybeSingle();
      if (!active) return;
      const hasInterests = Array.isArray(profile?.interests) && profile.interests.length > 0;
      const setupComplete = !profileError && Boolean(profile?.display_name?.trim() && profile?.country_code && profile?.preferred_language && hasInterests);
      if (!profile || !setupComplete) { router.replace("/onboarding"); return; }
      const countryName = new Intl.DisplayNames(["en"], { type: "region" }).of(profile.country_code) || profile.country_code;
      const languageName = new Intl.DisplayNames(["en"], { type: "language" }).of(profile.preferred_language) || profile.preferred_language;
      setPersonalization({ country: countryName, language: languageName, interests: profile.interests });
      setCheckingSession(false);
    };
    void supabaseCheck();
    return () => { active = false; };
  }, [router]);

  if (checkingSession) return <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] text-sm text-stone-600">Checking your secure WorldBrief session…</main>;

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
      <div className="border-b border-white/10 bg-[#111827] px-4 py-2 text-[10px] font-medium uppercase tracking-[.2em] text-white/75 sm:px-7">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <span>World news · Clear context</span>
          <span className="hidden sm:block">The world is moving. Stay informed.</span>
        </div>
      </div>
      <SiteHeader />
      <section className="border-b border-[#dedbd4] bg-[#f7f5f0]">
        <div className="mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-14">
          <div className="mb-7 flex items-center justify-between border-b border-[#242424] pb-3">
            <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">The WorldBrief edition</p>
            <p className="text-[10px] uppercase tracking-[.16em] text-[#77736d]">Independent · Global · Personal</p>
          </div>
          <div className="grid gap-10 lg:grid-cols-[1.25fr_.75fr] lg:items-end">
            <div>
              <p className="mb-5 text-[11px] font-semibold uppercase tracking-[.22em] text-[#a3292e]">A clearer view of a changing world</p>
              <h1 className="max-w-4xl font-serif text-[clamp(3.2rem,9vw,7.6rem)] leading-[.91] tracking-[-.065em] text-[#151515]">The world is moving<span className="text-[#a3292e]">.</span><br /><span className="italic text-[#77736d]">Understand</span> what matters.</h1>
              <p className="mt-7 max-w-2xl text-base leading-7 text-[#55534f] sm:text-lg sm:leading-8">Explore the stories shaping countries, markets, technology and everyday life — with concise context and transparent links to original publishers.</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href="/preferences" className="inline-flex min-h-12 items-center justify-center bg-[#a3292e] px-6 text-sm font-semibold text-white transition hover:bg-[#842126]">Personalise your briefing <span className="ml-3">↗</span></a>
                <a href="#sections" className="inline-flex min-h-12 items-center border border-[#bcb8b0] px-6 text-sm font-semibold text-[#252525] transition hover:border-[#171717]">Explore coverage</a>
              </div>
            </div>
            <aside className="border-t-4 border-[#a3292e] bg-[#eeece6] p-6 sm:p-8">
              <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#a3292e]">Your perspective</p>
              <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">One world. Many perspectives.</h2>
              <p className="mt-4 text-sm leading-6 text-[#5d5a55]">Choose the countries, languages and subjects you care about. WorldBrief is designed for readers across generations and regions.</p>
              <div className="mt-7 grid grid-cols-2 border-t border-[#d4d0c8] pt-5"><div><p className="font-serif text-2xl">01</p><p className="mt-1 text-[10px] uppercase tracking-[.15em] text-[#77736d]">My country</p></div><div><p className="font-serif text-2xl">02</p><p className="mt-1 text-[10px] uppercase tracking-[.15em] text-[#77736d]">The world</p></div></div>
            </aside>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex flex-col gap-3 border-b border-[#242424] pb-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">The reading desk</p><h2 className="mt-2 font-serif text-4xl tracking-[-.04em] sm:text-5xl">A world of coverage.</h2></div><p className="max-w-sm text-sm leading-6 text-[#77736d]">A preview of the subjects you’ll be able to follow. Live publisher feeds are not connected yet.</p></div>
        <div className="mt-7 grid gap-0 border-y border-[#d8d4cc] sm:grid-cols-2 sm:divide-x sm:divide-[#d8d4cc] lg:grid-cols-3">{sections.map(item => <a href="#sections" key={item.number} className="group flex min-h-[142px] items-start gap-5 border-b border-[#d8d4cc] px-1 py-6 transition hover:bg-[#efede7] sm:px-5 lg:border-b-0"><span className="pt-1 font-serif text-sm text-[#a3292e]">{item.number}</span><span className="min-w-0 flex-1"><span className="block font-serif text-2xl leading-tight tracking-tight group-hover:text-[#a3292e]">{item.name}</span><span className="mt-2 block text-sm leading-5 text-[#77736d]">{item.note}</span></span><span className="pt-1 text-xl text-[#a29d94] transition group-hover:translate-x-1 group-hover:text-[#a3292e]">↗</span></a>)}</div>
      </section>
      <section id="sections" className="border-y border-[#dedbd4] bg-[#eeece6]"><div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[.8fr_1.2fr]"><div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#a3292e]">Make it yours</p><h2 className="mt-3 max-w-md font-serif text-4xl leading-[1.02] tracking-[-.04em] sm:text-5xl">Follow the subjects that shape your world.</h2><p className="mt-5 max-w-md text-sm leading-7 text-[#625f59]">From public policy and business to science, education, sport, culture and community life, build a reading space around your interests.</p><a href="/preferences" className="mt-7 inline-flex border-b border-[#a3292e] pb-2 text-sm font-semibold text-[#a3292e]">Choose your interests <span className="ml-3">↗</span></a></div><div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">{["World Affairs","Business & Economy","Technology & AI","Science & Research","Education","Health & Wellbeing","Environment","Sports","Culture & Entertainment","Regional Perspectives","Jobs & Careers","Community Life"].map((item,index)=><div key={item} className="flex items-center justify-between border-b border-[#d2cec6] py-4 text-sm"><span>{item}</span><span className="font-serif text-[#a3292e]">{String(index+1).padStart(2,"0")}</span></div>)}</div></div></section>
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16"><div className="grid gap-6 border-l-4 border-[#a3292e] bg-[#171717] px-6 py-8 text-white sm:px-10 sm:py-10 md:grid-cols-[1fr_auto] md:items-end"><div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#e7a4a5]">WorldBrief</p><h2 className="mt-3 max-w-2xl font-serif text-3xl leading-tight tracking-tight sm:text-4xl">The world is moving. Stay informed.</h2><p className="mt-4 max-w-2xl text-sm leading-6 text-white/65">Personalised news discovery, clear summaries and transparent publisher sources — built for a global readership.</p></div><a href="/language-region" className="inline-flex min-h-11 items-center justify-center border border-white/35 px-5 text-sm font-semibold transition hover:bg-white hover:text-[#171717]">Set language & region ↗</a></div></section>
      <footer id="about" className="border-t border-[#d8d4cc] bg-[#f7f5f0]"><div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-8 text-xs text-[#77736d] sm:px-8 md:flex-row md:items-center md:justify-between"><span className="font-serif text-xl font-bold text-[#171717]">WorldBrief<span className="text-[#a3292e]">.</span></span><span>The world is moving. Stay informed.</span><span>© 2026 WorldBrief · Sources and context matter.</span></div></footer>
    </main>
  );
}
