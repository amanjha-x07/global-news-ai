"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const GROUPS = [
  { title: "Top stories & public affairs", note: "Major events and decisions shaping your country and the world.", topics: ["Breaking News","National News","World News","Politics","Government & Public Policy","Elections","International Relations","Diplomacy","Law & Justice","Civic Issues","Defence & Security","Human Rights"] },
  { title: "Money, markets & careers", note: "Follow the economy, your finances, industries and work opportunities.", topics: ["Business","Economy","Stock Market","Personal Finance","Banking","Taxes","Cryptocurrency & Digital Assets","Startups","Entrepreneurship","Companies & Industry","Trade","Real Estate","Government Jobs","Private Jobs & Careers","Career Guidance"] },
  { title: "Education & exams", note: "Learning resources, admissions, scholarships and competitive exams.", topics: ["Education","Schools & Colleges","Higher Education","Admissions","Scholarships","Study Abroad","Competitive Exams","UPSC","SSC & Banking Exams","GATE","JEE & NEET","Results & Exam Notifications","Skill Development"] },
  { title: "Technology & science", note: "Discover research, innovation and the technologies changing everyday life.", topics: ["Technology","Artificial Intelligence","Cybersecurity","Science","Space","Research & Innovation","Gadgets & Consumer Tech","Start-up Technology","Internet & Digital Policy"] },
  { title: "Health, society & environment", note: "Understand public health, communities and the planet.", topics: ["Health & Wellness","Public Health","Mental Wellbeing","Environment","Climate Change","Agriculture","Food & Nutrition","Society & Communities","Infrastructure","Transport","Energy","Disaster & Weather Updates"] },
  { title: "Life, culture & entertainment", note: "News and stories from culture, media and everyday interests.", topics: ["Sports","Cricket","Football","Other Sports","Entertainment","Movies & Television","Music","Books & Literature","Art & Culture","Travel","Lifestyle","Food","Fashion"] },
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
      setTopics((data?.interests || []).filter((topic: string) => ALL_TOPICS.includes(topic)));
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
    if (!user) { router.replace("/login"); return; }
    const { error: saveError } = await supabase.from("profiles").update({ interests: topics }).eq("id", user.id);
    setSaving(false);
    if (saveError) { setError("Your preferences could not be saved. Please try again."); return; }
    setMessage("Your news preferences have been saved.");
  }

  if (loading) return <main className="min-h-screen bg-[#f7f5f0] p-8 text-slate-900">Loading your preferences…</main>;

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-4 py-8 text-slate-900 sm:py-14">
      <section className="mx-auto max-w-4xl">
        <Link href="/" className="text-sm font-semibold text-red-700 hover:text-red-900">← Back to WorldBrief</Link>
        <header className="mt-8 border-b border-stone-300 pb-6">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-red-700">YOUR NEWS</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Preferences & Interests</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-600">Choose what matters to you. These topics help WorldBrief shape your personalised news feed. Select as many as you like—or leave some groups unselected.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white">{topics.length} topics selected</span>
            <button type="button" onClick={() => setTopics([])} className="text-sm font-semibold text-red-700 underline underline-offset-4">Clear all</button>
          </div>
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search topics, e.g. GATE, cricket, AI…" className="mt-5 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-red-700" />
        </header>
        <form onSubmit={save} className="py-7">
          <div className="space-y-8">
            {visibleGroups.map(group => (
              <section key={group.title}>
                <div className="mb-3"><h2 className="text-lg font-bold">{group.title}</h2><p className="mt-1 text-sm text-stone-500">{group.note}</p></div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {group.topics.map(topic => {
                    const active = selected.has(topic);
                    return <button key={topic} type="button" aria-pressed={active} onClick={() => toggle(topic)}
                      className={`min-h-12 rounded-xl border px-3 py-3 text-left text-sm font-medium transition ${active ? "border-red-700 bg-red-50 text-red-900" : "border-stone-300 bg-white text-stone-700 hover:border-stone-500"}`}>
                      <span className="mr-2 inline-block w-4">{active ? "✓" : "+"}</span>{topic}
                    </button>;
                  })}
                </div>
              </section>
            ))}
            {!visibleGroups.length && <p className="rounded-xl border border-stone-300 bg-white p-5 text-sm text-stone-600">No topics match your search.</p>}
          </div>
          {message && <p role="status" className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
          {error && <p role="alert" className="mt-6 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <button disabled={saving} className="mt-7 w-full rounded-full bg-slate-950 px-6 py-3.5 font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60">{saving ? "Saving…" : "Save preferences"}</button>
        </form>
      </section>
    </main>
  );
}
