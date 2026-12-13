"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const TOPICS = ["Politics","Business","Economy","Stock Market","Technology","Artificial Intelligence","Science","Education","Government Jobs","Competitive Exams","Current Affairs","International Relations","Startups","Sports","Entertainment","Health","Environment","Climate","Agriculture","Defence","Space","Travel","Lifestyle"];

export default function PreferencesPage() {
  const router = useRouter();
  const [topics,setTopics] = useState<string[]>([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [message,setMessage] = useState("");
  useEffect(() => {
    let active=true;
    (async()=> {
      const supabase=getSupabaseBrowserClient();
      const {data:{user}}=await supabase.auth.getUser();
      if(!user){router.replace("/login");return;}
      const {data}=await supabase.from("profiles").select("interests").eq("id",user.id).maybeSingle();
      if(active){setTopics(data?.interests||[]);setLoading(false);}
    })();
    return ()=>{active=false;};
  },[router]);
  function toggle(topic:string){setTopics(current=>current.includes(topic)?current.filter(x=>x!==topic):[...current,topic]);}
  async function save(e:FormEvent){e.preventDefault();setSaving(true);setMessage("");
    const supabase=getSupabaseBrowserClient();const {data:{user}}=await supabase.auth.getUser();
    if(!user){router.replace("/login");return;}
    const {error}=await supabase.from("profiles").update({interests:topics}).eq("id",user.id);
    setSaving(false);setMessage(error?"Could not save your preferences. Please try again.":"Your news preferences have been saved.");
  }
  if(loading)return <main className="min-h-screen bg-[#f7f5f0] p-8 text-slate-900">Loading preferences…</main>;
  return <main className="min-h-screen bg-[#f7f5f0] px-4 py-8 text-slate-900 sm:py-14"><section className="mx-auto max-w-3xl">
    <Link href="/" className="text-sm font-semibold text-red-700">← Back to WorldBrief</Link>
    <header className="mt-8 border-b border-stone-300 pb-6"><p className="text-xs font-bold uppercase tracking-[.2em] text-red-700">YOUR NEWS</p><h1 className="mt-2 font-serif text-4xl sm:text-5xl">Preferences & Interests</h1><p className="mt-3 max-w-xl text-sm leading-6 text-stone-600">Choose the subjects that matter to you. Your selections can guide your personalised news experience.</p></header>
    <form onSubmit={save} className="py-7"><div className="flex items-center justify-between"><h2 className="font-semibold">Your topics</h2><span className="text-sm text-stone-500">{topics.length} selected</span></div><div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">{TOPICS.map(topic=>{const active=topics.includes(topic);return <button key={topic} type="button" aria-pressed={active} onClick={()=>toggle(topic)} className={`rounded-xl border px-3 py-3 text-left text-sm transition ${active?"border-red-700 bg-red-50 text-red-900":"border-stone-300 bg-white text-stone-700 hover:border-stone-500"}`}><span className="mr-2">{active?"✓":"＋"}</span>{topic}</button>;})}</div>
    {message&&<p role="status" className="mt-5 rounded-lg bg-white p-3 text-sm">{message}</p>}<button disabled={saving} className="mt-6 w-full rounded-full bg-slate-950 px-6 py-3 font-semibold text-white disabled:opacity-60">{saving?"Saving…":"Save preferences"}</button></form>
  </section></main>;
}
