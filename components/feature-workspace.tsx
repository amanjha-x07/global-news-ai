"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Story = { id:string; title:string; url:string; publisherName:string; publishedAt:string|null; category:string|null; sourceExcerpt?:string|null; aiSummary?:string|null };
type Analysis = { summary:string; claims:Array<{claim:string;assessment:string;explanation:string;uncertainty:string;evidenceSourceIds:string[]}>; sourceComparison:string[]; limitations:string[] };
const CONFIG:Record<string,{desk:string;intro:string;action:string}> = {
 briefcast:{desk:"For You",intro:"Choose a news card and tap its Listen button. Each card generates audio for that report only.",action:"Play briefing"},
 storylens:{desk:"Top Stories",intro:"Select a story to explore its context, key claims and open questions.",action:"Explain this story"},
 "evidence-desk":{desk:"Top Stories",intro:"Inspect source records and see what the supplied reporting can—and cannot—establish.",action:"Analyse evidence"},
 "multiple-perspectives":{desk:"World",intro:"Compare the reporting sources available for the same edition. Different headlines are not automatically different facts.",action:"Compare sources"},
 timeline:{desk:"Top Stories",intro:"Follow reports in publication order. These are source timestamps, not independently verified event times.",action:"Build timeline"},
 "campus-brief":{desk:"Education",intro:"Education, campus, scholarship and public-notice reporting for your selected country.",action:"Refresh campus updates"},
 "student-hub":{desk:"Education",intro:"A student-focused feed covering education, science, technology and opportunities.",action:"Refresh student feed"},
 examprep:{desk:"Education",intro:"Study current-affairs developments with source-linked explanations. This is not a verified past-paper bank.",action:"Load current affairs"},
 "fact-check":{desk:"Top Stories",intro:"Review a specific report against the available source material. Headlines alone cannot establish truth.",action:"Review evidence"}
};
const domainFor=(slug:string)=>slug==="fact-check"?"research":slug==="storylens"?"research":slug==="evidence-desk"?"research":slug==="multiple-perspectives"?"world":slug==="timeline"?"live":slug==="campus-brief"||slug==="student-hub"||slug==="examprep"?"education":"research";
export default function FeatureWorkspace({slug,title}:{slug:string;title:string}){
 const [stories,setStories]=useState<Story[]>([]),[selected,setSelected]=useState<Story|null>(null),[language,setLanguage]=useState("en"),[country,setCountry]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[analysis,setAnalysis]=useState<Analysis|null>(null),[claim,setClaim]=useState(""),[audioUrl,setAudioUrl]=useState(""),[script,setScript]=useState(""),[interests,setInterests]=useState<string[]>([]),[audioStyle,setAudioStyle]=useState("professional"),[voiceStyle,setVoiceStyle]=useState("deep"),[presenterMode,setPresenterMode]=useState("both"),[speaking,setSpeaking]=useState(false),[audioMode,setAudioMode]=useState<"ai"|"device"|"">(""),[audioStoryId,setAudioStoryId]=useState(""),audioRef=useRef<HTMLAudioElement|null>(null);
 const cfg=CONFIG[slug];
 useEffect(()=>()=>{if(typeof window!=="undefined"&&"speechSynthesis" in window)window.speechSynthesis.cancel();audioRef.current?.pause();},[]);
 const visible=useMemo(()=>stories.slice(0,slug==="timeline"?60:40),[stories,slug]);
 useEffect(()=>{let active=true;(async()=>{try{const sb=getSupabaseBrowserClient();const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw new Error("Sign in to use your personalised "+title+" workspace.");const {data:profile}=await sb.from("profiles").select("country_code,preferred_language,interests").eq("id",session.user.id).maybeSingle();const lang=typeof profile?.preferred_language==="string"?profile.preferred_language:"en";const code=typeof profile?.country_code==="string"?profile.country_code:"";const savedInterests=Array.isArray(profile?.interests)?profile.interests.filter((value:unknown):value is string=>typeof value==="string"):[];if(active){setLanguage(lang);setCountry(code);setInterests(savedInterests)}const res=await fetch("/api/news?category="+encodeURIComponent(slug==="briefcast"?"For You":cfg.desk),{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});const data=await res.json();if(!res.ok)throw new Error(data.error||"News is temporarily unavailable.");const rows=(data.articles||[]).map((x:Record<string,unknown>)=>({id:String(x.id||x.url),title:String(x.title||""),url:String(x.url||""),publisherName:String(x.publisherName||"Publisher"),publishedAt:typeof x.publishedAt==="string"?x.publishedAt:null,category:typeof x.category==="string"?x.category:null,sourceExcerpt:typeof x.sourceExcerpt==="string"?x.sourceExcerpt:null,aiSummary:typeof x.aiSummary==="string"?x.aiSummary:null})).filter((x:Story)=>x.title&&/^https?:\/\//.test(x.url));if(active){setStories(rows);setSelected(rows[0]||null);if(!rows.length)setError("No matching reports are available for this edition right now.")}}catch(e){if(active)setError(e instanceof Error?e.message:"Could not load this workspace.")}finally{if(active)setLoading(false)}})();return()=>{active=false}},[cfg.desk,title]);
 async function analyse(){if(!selected)return;setBusy(true);setError("");setAnalysis(null);try{const sb=getSupabaseBrowserClient();const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw new Error("Please sign in again.");const sourceList=(slug==="multiple-perspectives"?stories.filter(s=>s.category===selected.category).slice(0,8):[selected]).map((s,i)=>({id:"source"+i,title:s.title,publisher:s.publisherName,url:s.url,publishedAt:s.publishedAt,excerpt:slug==="fact-check"&&claim.trim()?("Claim to review: "+claim.trim()+"\\n"+(s.sourceExcerpt||s.aiSummary||"")):(s.sourceExcerpt||s.aiSummary||null)}));const response=await fetch("/api/intelligence/analyze",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({domain:domainFor(slug),language,sources:sourceList})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Analysis unavailable.");setAnalysis(data.result)}catch(e){setError(e instanceof Error?e.message:"Analysis failed.")}finally{setBusy(false)}}
 function makeLocalBriefing(story:Story){
  const detail=story.aiSummary||story.sourceExcerpt||"The original publisher report is available through the source link.";
  return "WorldBrief selected story. "+story.title+". Reported by "+story.publisherName+". "+String(detail).replace(/https?:\/\/\S+/g,"").slice(0,900)+" Follow the original publisher for the full report.";
 }
 async function speakOnDevice(textToSpeak:string){
  if(typeof window==="undefined"||!("speechSynthesis" in window)){setError("Audio playback is not supported by this browser. Try opening WorldBrief in Chrome.");return;}
  const synthesis=window.speechSynthesis;
  synthesis.cancel();
  // Android and some mobile browsers load their voice list asynchronously.
  let voices=synthesis.getVoices();
  if(!voices.length){
   await new Promise<void>(resolve=>{
    const timeout=window.setTimeout(resolve,1200);
    synthesis.addEventListener("voiceschanged",()=>{window.clearTimeout(timeout);resolve();},{once:true});
   });
   voices=synthesis.getVoices();
  }
  const languageBase=language.toLowerCase().split("-")[0];
  const regionByLanguage:Record<string,string>={en:country==="IN"?"IN":"US",hi:"IN",bn:"IN",pa:"IN",gu:"IN",mr:"IN",ta:"IN",te:"IN",kn:"IN",ml:"IN",ur:"PK",ne:"NP",si:"LK",ar:"SA",zh:"CN",pt:"BR"};
  const targetLocale=language.includes("-")?language:languageBase+"-"+(regionByLanguage[languageBase]||"");
  const matching=voices.filter(voice=>voice.lang.toLowerCase().split("-")[0]===languageBase);
  const voice=matching.find(item=>item.lang.toLowerCase()===targetLocale.toLowerCase())
   ||matching.find(item=>item.localService)
   ||matching[0];
  // Some Android browsers expose no voice list until the first utterance.
  // Still try the system default voice with the requested locale instead of
  // blocking playback when getVoices() is empty or has no exact language match.
  const utterance=new SpeechSynthesisUtterance(textToSpeak);
  utterance.lang=voice?.lang||targetLocale||language;
  if(voice) utterance.voice=voice;
  utterance.rate=0.91;
  utterance.pitch=voiceStyle==="deep"?0.88:voiceStyle==="female"?1.04:0.98;
  utterance.volume=1;
  utterance.onstart=()=>setSpeaking(true);
  utterance.onend=()=>setSpeaking(false);
  utterance.onerror=()=>{setSpeaking(false);setError("Your selected-language device voice could not play this briefing. Check the phone's text-to-speech settings and try again.");};
  synthesis.speak(utterance);
 }
 function stopBriefing(){if(typeof window!=="undefined"&&"speechSynthesis" in window)window.speechSynthesis.cancel();audioRef.current?.pause();setSpeaking(false);}
 async function generateBriefcast(story:Story){
  if(!story||busy)return;
  stopBriefing();audioRef.current?.pause();setSelected(story);setAudioStoryId(story.id);
  setBusy(true);setError("");setScript("");setAudioUrl("");setAudioMode("");
  const chosenStory=story;
  const localScript=makeLocalBriefing(chosenStory);
  try{
   const sb=getSupabaseBrowserClient();const {data:{session}}=await sb.auth.getSession();
   if(!session?.access_token)throw new Error("Please sign in again.");
   const response=await fetch("/api/briefcast",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},signal:AbortSignal.timeout(65000),body:JSON.stringify({language,country,audioStyle,voiceStyle,presenterMode,stories:[{title:chosenStory.title,publisher:chosenStory.publisherName,category:chosenStory.category,publishedAt:chosenStory.publishedAt,url:chosenStory.url,excerpt:chosenStory.sourceExcerpt,summary:chosenStory.aiSummary}]})});
   const data=await response.json();
   if(typeof data.script==="string")setScript(data.script);
   if(response.ok&&typeof data.audio==="string"&&data.audio){
    const binary=atob(data.audio);const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    const blob=new Blob([bytes],{type:data.mimeType||"audio/wav"});setAudioUrl(URL.createObjectURL(blob));setAudioMode("ai");
   }else{
    if(typeof data.script==="string"&&data.script.trim()){
     setScript(data.script);setAudioMode("device");
     setError(typeof data.message==="string"?data.message:"Playing this selected report with your device voice.");
     void speakOnDevice(data.script);
    }else{
     setScript("");setAudioMode("");
     setError(typeof data.error==="string"?data.error:"A full article summary was unavailable, so BriefCast did not play a headline-only fallback.");
    }
   }
  }catch(e){
   setScript("");setAudioMode("");
   setError(e instanceof Error&&e.name==="AbortError"?"BriefCast timed out. No headline-only audio was played; please retry.":"BriefCast could not load the full report. No headline-only audio was played; please retry.");
  }finally{setBusy(false);}
 }
 const date=(value:string|null)=>value?new Intl.DateTimeFormat(language,{dateStyle:"medium",timeStyle:"short"}).format(new Date(value)):"Date unavailable";
 return <section className="my-8 border border-[#d8d4cc] bg-white p-5 sm:p-7">
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e5df] pb-4"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a3292e]">Personalised workspace</p><h2 className="mt-1 font-serif text-2xl">{title}</h2><p className="mt-2 text-xs text-[#77736d]">Edition: {country||"Your country"} · Language: {language.toUpperCase()}</p></div><a href="/preferences" className="text-xs font-bold text-[#a3292e] underline">Edit interests ↗</a></div>
  <p className="py-4 text-sm leading-6 text-[#625f59]">{cfg.intro}</p>
  {slug==="briefcast"? <div className="relative mb-6 overflow-hidden rounded-[26px] border border-[#34383d] bg-[radial-gradient(circle_at_top_right,#56333a_0%,#20252b_38%,#12171d_100%)] p-5 text-white shadow-[0_18px_50px_rgba(20,20,20,.16)] sm:p-7"><div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full border border-white/10"/><div className="pointer-events-none absolute -right-2 top-4 h-28 w-28 rounded-full border border-white/10"/><div className="relative"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.22em] text-[#e8b9ad]"><span className="h-2 w-2 rounded-full bg-[#e8b9ad]"/> WORLDBRIEF · AUDIO EDITION</div><span className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-white/75">{country||"YOUR EDITION"} · {language.toUpperCase()}</span></div><div className="mt-7 grid gap-5 md:grid-cols-[1fr_auto] md:items-end"><div><p className="text-[11px] font-semibold uppercase tracking-[.2em] text-white/45">Your personal news briefing</p><h3 className="mt-2 max-w-xl font-serif text-3xl leading-tight tracking-tight sm:text-4xl">The Daily Briefing<span className="text-[#d98c83]">.</span></h3><p className="mt-3 max-w-lg text-sm leading-6 text-white/65">Select a report below. Audio will contain only that selected story, matched to your saved interests.</p></div><div className="hidden h-24 w-24 items-center justify-center rounded-full border border-white/15 bg-white/[.04] md:flex"><div className="flex h-14 items-end gap-1">{[18,30,42,25,36,16,28].map((h,i)=><span key={i} className="w-1.5 rounded-full bg-[#d98c83]" style={{height:h+"px"}}/>)}</div></div></div><div className="mt-6 border-t border-white/10 pt-4"><div className="flex items-center justify-between gap-3"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-white/45">Your selected interests</p><a href="/preferences" className="text-[11px] font-semibold text-[#e8b9ad] underline underline-offset-4">Manage interests ↗</a></div><div className="mt-3 flex flex-wrap gap-2">{interests.length?interests.slice(0,10).map(topic=><span key={topic} className="rounded-full border border-white/10 bg-white/[.06] px-3 py-1.5 text-[10px] text-white/80">{topic}</span>):<span className="text-xs text-white/60">Choose interests to personalise your briefing.</span>}</div></div><div className="mt-5 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3"><label className="text-[11px] font-semibold text-white/65">Broadcast style<select value={audioStyle} onChange={e=>setAudioStyle(e.target.value)} className="mt-2 w-full rounded-lg border border-white/15 bg-[#252a30] px-3 py-2 text-xs text-white"><option value="professional">Professional TV News</option><option value="podcast">Premium News Podcast</option><option value="radio">Live Radio News</option></select></label><label className="text-[11px] font-semibold text-white/65">Voice character<select value={voiceStyle} onChange={e=>setVoiceStyle(e.target.value)} className="mt-2 w-full rounded-lg border border-white/15 bg-[#252a30] px-3 py-2 text-xs text-white"><option value="deep">Deep anchor</option><option value="natural">Natural voice</option><option value="female">Higher-pitched anchor</option></select></label><label className="text-[11px] font-semibold text-white/65">Presenter format<select value={presenterMode} onChange={e=>setPresenterMode(e.target.value)} className="mt-2 w-full rounded-lg border border-white/15 bg-[#252a30] px-3 py-2 text-xs text-white"><option value="both">Two-host conversation</option><option value="single">Single anchor</option></select></label></div><div className="mt-6 flex flex-wrap items-center gap-3"><span className="rounded-full border border-white/15 px-4 py-2 text-xs text-white/70">Choose any report below to listen</span>{speaking?<button onClick={stopBriefing} className="rounded-full border border-white/25 px-5 py-3 text-xs font-semibold text-white/85 hover:bg-white/10">Stop audio</button>:null}<span className="text-[11px] text-white/45">Per-story audio · {audioMode==="device"?"device voice":audioMode==="ai"?"AI voice":"ready"}</span></div>{busy?<p className="mt-4 text-xs text-white/55">Preparing your briefing…</p>:null}{script?<details className="mt-5 border-t border-white/10 pt-4" open={false}><summary className="cursor-pointer text-xs font-semibold text-white/70">Read the briefing script</summary><p className="mt-3 whitespace-pre-line text-sm leading-7 text-white/80">{script}</p></details>:null}</div></div>:null}
  {slug==="daily-quiz"?<a href="/daily-quiz" className="mb-4 inline-block rounded-full bg-[#a3292e] px-5 py-3 text-sm font-bold text-white">Open current-affairs quiz ↗</a>:null}
  {loading?<p className="py-8 text-sm text-[#77736d]">Loading your country edition…</p>:null}
  {error?<p role="status" className="my-3 border-l-2 border-[#a3292e] bg-[#f7f5f0] p-3 text-sm text-[#625f59]">{error}</p>:null}
  {!loading&&visible.length>0?<div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
   <div className="grid content-start gap-2">{visible.map(story=><article key={story.id} className={"border p-4 transition "+(selected?.id===story.id?"border-[#a3292e] bg-[#fbf3f1]":"border-[#e8e5df] bg-[#fbfaf7]")}><button onClick={()=>{stopBriefing();audioRef.current?.pause();setSelected(story);setAnalysis(null);setError("")}} className="block w-full text-left"><span className="text-[9px] font-bold uppercase tracking-wider text-[#a3292e]">{story.category||cfg.desk} · {story.publisherName}</span><span className="mt-2 block font-serif text-base font-semibold leading-snug">{story.title}</span><span className="mt-2 block text-[10px] text-[#88837b]">{date(story.publishedAt)}</span></button>{slug==="briefcast"?<div className="mt-3 flex flex-wrap items-center gap-2"><button onClick={()=>generateBriefcast(story)} disabled={busy} className="rounded-full bg-[#a3292e] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy&&audioStoryId===story.id?"Preparing audio…":audioStoryId===story.id&&(speaking||audioUrl)?"Regenerate audio":"▶ Listen to this story"}</button>{audioStoryId===story.id&&speaking?<button onClick={stopBriefing} className="rounded-full border border-[#c9c4bb] px-3 py-2 text-xs font-semibold">Stop</button>:null}</div>:null}{slug==="briefcast"&&audioStoryId===story.id&&audioUrl?<div className="mt-3 rounded-lg bg-white p-2"><audio ref={audioRef} controls autoPlay src={audioUrl} onEnded={()=>setSpeaking(false)} onPlay={()=>setSpeaking(true)} onPause={()=>setSpeaking(false)} className="w-full"/></div>:null}{slug==="briefcast"&&audioStoryId===story.id&&script?<details className="mt-3 text-xs"><summary className="cursor-pointer font-semibold text-[#625f59]">Read audio script</summary><p className="mt-2 whitespace-pre-line leading-6 text-[#625f59]">{script}</p></details>:null}</article>)}</div>
   <div className="border border-[#e8e5df] bg-[#fbfaf7] p-4 sm:p-5">{selected?<><p className="text-[10px] font-bold uppercase tracking-wider text-[#a3292e]">Selected report</p><h3 className="mt-2 font-serif text-xl leading-snug">{selected.title}</h3><p className="mt-2 text-xs text-[#77736d]">{selected.publisherName} · {date(selected.publishedAt)}</p>{selected.aiSummary?<p className="mt-4 text-sm leading-6 text-[#625f59]">{selected.aiSummary}</p>:null}<a href={selected.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-xs font-bold text-[#a3292e] underline">Open original report ↗</a>
   {slug!=="briefcast"&&slug!=="campus-brief"&&slug!=="student-hub"&&slug!=="examprep"?<button onClick={analyse} disabled={busy} className="mt-5 block w-full rounded-full bg-[#171717] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Analysing source…":cfg.action}</button>:null}
   {slug==="fact-check"?<div className="mt-4"><label className="block text-xs font-semibold">Claim you want to examine (optional)</label><textarea value={claim} onChange={e=>setClaim(e.target.value)} rows={3} placeholder="Write a specific factual claim from this report…" className="mt-2 w-full border border-[#d8d4cc] bg-white p-3 text-sm"/></div>:null}
   {analysis?<div className="mt-5 space-y-4 border-t border-[#e8e5df] pt-4"><div><h4 className="font-serif text-lg">AI source analysis</h4><p className="mt-2 text-sm leading-6">{analysis.summary}</p></div>{analysis.claims.map((c,i)=><article key={i} className="border-l-2 border-[#a3292e] pl-3"><p className="text-xs font-bold">{c.claim}</p><p className="mt-1 text-[10px] font-bold uppercase text-[#a3292e]">{c.assessment.replace(/_/g," ")}</p><p className="mt-1 text-xs leading-5 text-[#625f59]">{c.explanation}</p><p className="mt-1 text-[10px] text-[#77736d]">{c.uncertainty}</p></article>)}{analysis.sourceComparison.map((x,i)=><p key={"c"+i} className="text-xs leading-5">{x}</p>)}{analysis.limitations.map((x,i)=><p key={"l"+i} className="text-[10px] leading-5 text-[#77736d]">Limit: {x}</p>)}</div>:null}</>:<p className="text-sm text-[#77736d]">Choose a report to continue.</p>}</div>
  </div>:null}
  {slug==="timeline"&&visible.length>0?<p className="mt-4 text-[10px] leading-5 text-[#77736d]">Timeline entries are ordered by publisher-reported publication time. WorldBrief does not label a new article as a correction unless the publisher identifies it as one.</p>:null}
  {slug==="briefcast"?<p className="mt-2 text-[10px] leading-5 text-[#77736d]">Each news card has its own Listen button. Audio narrates that report using the available source summary; open the publisher for full details.</p>:null}
 </section>
}
