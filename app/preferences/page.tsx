"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const GROUPS = [
  { title: "Top stories & public affairs", note: "Local, national and international events, institutions and public decisions.", topics: [
    "Breaking News","World News","Regional News","Local & Community News","National News","Politics","Government & Public Policy","Elections","International Relations","Diplomacy","Law & Justice","Human Rights","Civil Rights","Public Safety","Defence & Security","Migration & Immigration","Public Services","Social Policy","Fact Checks & Media Literacy"
  ]},
  { title: "Business, money & work", note: "Follow livelihoods, markets, industries, personal finance and careers around the world.", topics: [
    "Business","Global Economy","Local Economy","Stock Market","Financial Markets","Personal Finance","Banking","Taxes","Insurance","Cryptocurrency & Digital Assets","Startups","Entrepreneurship","Companies & Industry","Trade & Supply Chains","Real Estate","Consumer Rights","Retail & E-commerce","Workplace & Labour","Government Jobs","Private Jobs & Careers","Career Guidance","Small Business"
  ]},
  { title: "Education, learning & opportunities", note: "Useful for school learners, university students, educators, families and lifelong learners.", topics: [
    "Education","Schools & Colleges","Higher Education","Admissions","Scholarships","Study Abroad","Online Learning","Teaching & Research","Student Life","Competitive Exams","UPSC","SSC & Banking Exams","GATE","JEE & NEET","International Exams","Results & Exam Notifications","Skill Development","Vocational Training","Libraries & Open Learning"
  ]},
  { title: "Technology, science & innovation", note: "Understand discoveries, digital life and technologies changing society.", topics: [
    "Technology","Artificial Intelligence","Cybersecurity","Privacy & Digital Rights","Science","Space & Astronomy","Research & Innovation","Gadgets & Consumer Tech","Telecommunications","Internet & Digital Policy","Robotics","Gaming & Esports","Future of Work","Engineering","Mathematics"
  ]},
  { title: "Health, wellbeing & medicine", note: "Evidence-led coverage for people, families, communities and public health.", topics: [
    "Health & Wellness","Public Health","Mental Wellbeing","Medical Research","Healthcare Systems","Medicine & Treatments","Nutrition & Food Safety","Fitness & Active Living","Ageing & Healthy Living","Disability & Accessibility","Family Health","Child & Adolescent Health"
  ]},
  { title: "Environment, climate & living world", note: "Stories about the planet, natural resources, food systems and resilience.", topics: [
    "Environment","Climate Change","Weather & Forecasts","Disaster & Emergency Updates","Agriculture","Food Systems","Water & Oceans","Wildlife & Biodiversity","Energy","Renewable Energy","Infrastructure","Transport & Mobility","Cities & Housing","Rural Communities","Sustainability"
  ]},
  { title: "Society, people & everyday life", note: "Community life, rights, culture, public services and changing societies.", topics: [
    "Society & Communities","Family & Parenting","Children & Youth","Older Adults & Retirement","Work & Employment","Housing & Cost of Living","Relationships & Social Issues","Religion & Belief","Philanthropy & Nonprofits","Volunteering","Accessibility & Inclusion","Human Development"
  ]},
  { title: "Sports & competition", note: "International competitions, local clubs, athletes and sporting culture.", topics: [
    "Sports","Cricket","Football","Basketball","Tennis","Athletics","Motorsport","Rugby","Hockey","Olympics & Paralympics","Other Sports","Sports Business"
  ]},
  { title: "Arts, culture & entertainment", note: "Creative work and cultural stories from communities across the world.", topics: [
    "Entertainment","Movies & Television","Music","Books & Literature","Art & Culture","History & Heritage","Theatre & Dance","Photography","Celebrities & Public Figures","Digital Creators","Fashion","Lifestyle","Food & Cooking","Travel & Tourism"
  ]},
  { title: "Regional perspectives", note: "Choose coverage from the parts of the world you want to understand.", topics: [
    "Africa","Asia-Pacific","Central Asia","East Asia","South Asia","Southeast Asia","Europe","Middle East & North Africa","North America","Latin America & Caribbean","Oceania","Indigenous Peoples & Communities"
  ]},
];

const ALL_TOPICS = GROUPS.flatMap(group => group.topics);

export default function PreferencesPage() {
  const router = useRouter();
  const [topics, setTopics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const selected = useMemo(() => new Set(topics), [topics]);
  const visibleGroups = useMemo(() => GROUPS.map(group => ({ ...group, topics: group.topics.filter(topic => topic.toLowerCase().includes(search.toLowerCase().trim())) })).filter(group => group.topics.length), [search]);

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/login"); return; }
      const { data, error: loadError } = await supabase.from("profiles").select("interests").eq("id", user.id).maybeSingle();
      if (!active) return;
      if (loadError) setError("Your saved topics could not be loaded. Please refresh.");
      setTopics(Array.isArray(data?.interests) ? data.interests : []);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [router]);

  function toggle(topic: string) {
    setTopics(current => current.includes(topic) ? current.filter(item => item !== topic) : [...current, topic]);
    setMessage(""); setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setMessage(""); setError("");
    const supabase = getSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); router.replace("/login"); return; }
    const { error: saveError } = await supabase.from("profiles").update({ interests: topics }).eq("id", user.id);
    setSaving(false);
    if (saveError) { setError("Your preferences could not be saved. Please try again."); return; }
    setMessage("Saved successfully. Returning to WorldBrief…");
    window.setTimeout(() => router.replace("/"), 650);
  }

  if (loading) return <main className="min-h-screen bg-[#f7f5f0] p-8 text-slate-900">Loading your preferences…</main>;

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-4 py-8 text-slate-900 sm:py-14">
      <section className="mx-auto max-w-5xl">
        <Link href="/" className="text-sm font-semibold text-[#a3292e] hover:text-[#842126]">← Back to WorldBrief</Link>
        <header className="mt-8 border-b border-stone-300 pb-6">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">YOUR NEWS</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Preferences & Interests</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-stone-600">Choose the subjects and regions that matter to you. WorldBrief is designed for readers of different ages, backgrounds and countries. Select any combination; there is no required set of interests.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#171717] px-4 py-2 text-sm font-semibold text-white">{topics.length} topics selected</span>
            <button type="button" onClick={() => { setTopics([]); setMessage(""); }} className="text-sm font-semibold text-[#a3292e] underline underline-offset-4">Clear all</button>
          </div>
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search any topic, region or interest…" className="mt-5 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#a3292e]" />
        </header>
        <form onSubmit={save} className="py-7">
          <div className="space-y-9">
            {visibleGroups.map(group => (
              <section key={group.title}>
                <div className="mb-3"><h2 className="text-lg font-bold">{group.title}</h2><p className="mt-1 text-sm text-stone-500">{group.note}</p></div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {group.topics.map(topic => {
                    const active = selected.has(topic);
                    return <button key={topic} type="button" aria-pressed={active} onClick={() => toggle(topic)}
                      className={`min-h-12 rounded-xl border px-3 py-3 text-left text-sm font-medium transition ${active ? "border-[#a3292e] bg-[#f7e9e7] text-[#842126]" : "border-stone-300 bg-[#eeece6] text-[#171717] hover:border-stone-500"}`}>
                      <span className="mr-2 inline-block w-4">{active ? "✓" : "+"}</span>{topic}
                    </button>;
                  })}
                </div>
              </section>
            ))}
            {!visibleGroups.length && <p className="rounded-xl border border-stone-300 bg-white p-5 text-sm text-stone-600">No topics match your search.</p>}
          </div>
          {message && <p role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
          {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <button disabled={saving} className="mt-7 w-full rounded-full bg-[#a3292e] px-6 py-3.5 font-semibold text-white transition hover:bg-[#842126] disabled:opacity-60">{saving ? "Saving…" : "Save preferences"}</button>
        </form>
      </section>
    </main>
  );
}
