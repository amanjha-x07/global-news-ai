"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Story = {
  id: string;
  title: string;
  url: string;
  publisherName: string;
  publishedAt: string | null;
  category: string | null;
  aiSummary?: string | null;
};

export default function PersonalizedStoriesPanel({ section }: { section: string }) {
  const [stories, setStories] = useState<Story[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [language, setLanguage] = useState("en");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
          if (active) { setMessage("Sign in to see content matched to your interests."); setLoading(false); }
          return;
        }
        const { data: profile, error } = await supabase.from("profiles")
          .select("interests,preferred_language").eq("id", session.user.id).maybeSingle();
        if (error) throw error;
        const selected = Array.isArray(profile?.interests)
          ? profile.interests.filter((value: unknown): value is string => typeof value === "string" && value.trim().length > 0)
          : [];
        if (!active) return;
        setInterests(selected);
        setLanguage(typeof profile?.preferred_language === "string" ? profile.preferred_language : "en");
        if (!selected.length) {
          setMessage("Choose at least one interest in Preferences & Interests to personalise this section.");
          setLoading(false);
          return;
        }
        const response = await fetch("/api/news", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Personalised reports are temporarily unavailable.");
        if (!active) return;
        setStories(Array.isArray(payload.articles) ? payload.articles.slice(0, 6).map((item: {
          id?: string; title: string; url: string; publisherName?: string; publishedAt?: string | null;
          category?: string | null; aiSummary?: string | null;
        }) => ({
          id: item.id || item.url,
          title: item.title,
          url: item.url,
          publisherName: item.publisherName || "Original publisher",
          publishedAt: item.publishedAt || null,
          category: item.category || null,
          aiSummary: item.aiSummary || null,
        })) : []);
        if (!payload.articles?.length) setMessage("No recent reports match your selected interests yet.");
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "Personalised reports are temporarily unavailable.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const dateLabel = (value: string | null) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
  };

  return (
    <section className="my-8 border border-[#d8d4cc] bg-white p-5 sm:p-7" aria-label={`Personalised reports for ${section}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e8e5df] pb-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">Matched to your profile</p>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl">Your selected interests in {section}</h2>
          <p className="mt-2 text-xs leading-5 text-[#77736d]">Stories below are selected from your saved topics and reading language.</p>
        </div>
        <a href="/preferences" className="text-xs font-bold text-[#a3292e] underline underline-offset-4">Edit interests ↗</a>
      </div>
      {interests.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{interests.slice(0, 12).map(item => <span key={item} className="rounded-full border border-[#ded4ce] bg-[#fbfaf7] px-3 py-1.5 text-[10px] font-semibold text-[#625f59]">{item}</span>)}</div>}
      {loading ? <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="h-24 animate-pulse bg-[#f1efea]" /><div className="h-24 animate-pulse bg-[#f1efea]" /></div> : stories.length ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {stories.map(story => <article key={story.id} className="border border-[#e8e5df] bg-[#fbfaf7] p-4">
            <p className="text-[9px] font-bold uppercase tracking-[.15em] text-[#a3292e]">{story.category || "Selected topic"} · {story.publisherName}</p>
            <a href={story.url} target="_blank" rel="noopener noreferrer" className="mt-2 block font-serif text-lg font-semibold leading-snug hover:text-[#a3292e]">{story.title} ↗</a>
            {story.aiSummary && <p className="mt-2 text-xs leading-5 text-[#625f59]">{story.aiSummary}</p>}
            {story.publishedAt && <p className="mt-2 text-[10px] text-[#88837b]">{dateLabel(story.publishedAt)}</p>}
          </article>)}
        </div>
      ) : <p className="mt-5 border-l-2 border-[#a3292e] bg-[#f7f5f0] px-4 py-3 text-xs leading-5 text-[#625f59]">{message || "No matching reports are available right now."}</p>}
    </section>
  );
}
