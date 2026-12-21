"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Story = { id:string; title:string; url:string; publisherName:string; publishedAt:string|null; category:string; aiSummary?:string|null };
type Tab = "today"|"opportunities"|"learning"|"all";
const COPY:Record<string,Record<string,string>> = {
 en:{edition:"PERSONALISED STUDENT EDITION",today:"Today's briefing",opportunities:"Opportunities",learning:"Learn with the news",all:"All updates",forYou:"For you",empty:"No matching reports are available right now.",source:"Original report",why:"Why this matters",open:"Read original report",refresh:"Refresh updates",edit:"Edit interests",loading:"Preparing your personalised edition…",verified:"Source-linked reporting",notice:"Only opportunities and notices reported by a source are shown. Check the original notice for eligibility and deadlines.",quiz:"Open current-affairs quiz",weekly:"Weekly learning",campus:"Campus & education",jobs:"Jobs & internships",scholarships:"Scholarships & fellowships",science:"Science & technology"},
 hi:{edition:"आपका व्यक्तिगत छात्र संस्करण",today:"आज की मुख्य जानकारी",opportunities:"अवसर",learning:"खबरों के साथ सीखें",all:"सभी अपडेट",forYou:"आपके लिए",empty:"अभी कोई संबंधित रिपोर्ट उपलब्ध नहीं है।",source:"मूल रिपोर्ट",why:"यह क्यों महत्वपूर्ण है",open:"मूल रिपोर्ट पढ़ें",refresh:"अपडेट रीफ़्रेश करें",edit:"रुचियाँ बदलें",loading:"आपका व्यक्तिगत संस्करण तैयार हो रहा है…",verified:"स्रोत से जुड़ी खबरें",notice:"यहाँ केवल स्रोत में प्रकाशित अवसर और सूचनाएँ दिखाई जाती हैं। पात्रता और अंतिम तिथि मूल सूचना में जाँचें।",quiz:"करेंट अफेयर्स क्विज़ खोलें",weekly:"साप्ताहिक अध्ययन",campus:"कैंपस और शिक्षा",jobs:"नौकरियाँ और इंटर्नशिप",scholarships:"छात्रवृत्ति और फ़ेलोशिप",science:"विज्ञान और तकनीक"},
 es:{edition:"EDICIÓN ESTUDIANTIL PERSONALIZADA",today:"Resumen de hoy",opportunities:"Oportunidades",learning:"Aprende con las noticias",all:"Todas las novedades",forYou:"Para ti",empty:"No hay noticias relacionadas disponibles ahora.",source:"Informe original",why:"Por qué importa",open:"Leer informe original",refresh:"Actualizar",edit:"Editar intereses",loading:"Preparando tu edición personalizada…",verified:"Noticias con fuentes",notice:"Solo se muestran oportunidades publicadas por una fuente. Consulta el aviso original.",quiz:"Abrir cuestionario de actualidad",weekly:"Aprendizaje semanal",campus:"Campus y educación",jobs:"Empleo y prácticas",scholarships:"Becas e investigación",science:"Ciencia y tecnología"},
 fr:{edition:"ÉDITION ÉTUDIANTE PERSONNALISÉE",today:"Le briefing du jour",opportunities:"Opportunités",learning:"Apprendre avec l’actualité",all:"Toutes les actualités",forYou:"Pour vous",empty:"Aucun article correspondant pour le moment.",source:"Article original",why:"Pourquoi c’est important",open:"Lire l’article original",refresh:"Actualiser",edit:"Modifier les intérêts",loading:"Préparation de votre édition…",verified:"Actualités avec sources",notice:"Seules les opportunités publiées par une source sont affichées. Vérifiez l’avis original.",quiz:"Ouvrir le quiz d’actualité",weekly:"Apprentissage hebdomadaire",campus:"Campus et éducation",jobs:"Emplois et stages",scholarships:"Bourses et recherche",science:"Sciences et technologie"},
 bn:{edition:"ব্যক্তিগত ছাত্র সংস্করণ",today:"আজকের সংক্ষিপ্ত সংবাদ",opportunities:"সুযোগ",learning:"সংবাদের মাধ্যমে শিখুন",all:"সব আপডেট",forYou:"আপনার জন্য",empty:"এখন কোনো প্রাসঙ্গিক প্রতিবেদন নেই।",source:"মূল প্রতিবেদন",why:"কেন গুরুত্বপূর্ণ",open:"মূল প্রতিবেদন পড়ুন",refresh:"আপডেট রিফ্রেশ করুন",edit:"আগ্রহ সম্পাদনা",loading:"আপনার সংস্করণ প্রস্তুত হচ্ছে…",verified:"সূত্র-সংযুক্ত সংবাদ",notice:"শুধু সূত্রে প্রকাশিত সুযোগ দেখানো হয়। যোগ্যতা ও সময়সীমা মূল বিজ্ঞপ্তিতে যাচাই করুন।",quiz:"কারেন্ট অ্যাফেয়ার্স কুইজ",weekly:"সাপ্তাহিক শেখা",campus:"ক্যাম্পাস ও শিক্ষা",jobs:"চাকরি ও ইন্টার্নশিপ",scholarships:"বৃত্তি ও ফেলোশিপ",science:"বিজ্ঞান ও প্রযুক্তি"},
 ar:{edition:"نسخة طلابية مخصصة",today:"موجز اليوم",opportunities:"الفرص",learning:"تعلّم من الأخبار",all:"كل التحديثات",forYou:"لك",empty:"لا توجد تقارير مطابقة حالياً.",source:"التقرير الأصلي",why:"لماذا يهم",open:"قراءة التقرير الأصلي",refresh:"تحديث الأخبار",edit:"تعديل الاهتمامات",loading:"جارٍ إعداد نسختك المخصصة…",verified:"أخبار مرتبطة بالمصادر",notice:"تُعرض الفرص المنشورة من مصادر فقط. تحقق من الأهلية والمواعيد في الإعلان الأصلي.",quiz:"افتح اختبار الشؤون الجارية",weekly:"التعلم الأسبوعي",campus:"الحرم والتعليم",jobs:"وظائف وتدريب",scholarships:"منح وزمالات",science:"العلوم والتكنولوجيا"}
};
const dateLabel=(value:string|null,lang:string)=>value?new Intl.DateTimeFormat(lang==="hi"?"hi-IN":lang==="ar"?"ar":lang==="bn"?"bn-BD":lang==="es"?"es":lang==="fr"?"fr":"en-IN",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value)):"";
const isOpportunity=(s:Story)=>/scholarship|fellowship|internship|intern |job opening|recruitment|admission|application deadline|vacan|भर्ती|छात्रवृत्ति|प्रवेश|इंटर्नशिप/i.test(s.title+" "+s.category);
const isLearning=(s:Story)=>/science|technology|research|artificial intelligence|education|skill|innovation|space|विज्ञान|तकनीक|शिक्षा|अनुसंधान/i.test(s.title+" "+s.category);
const isCampusRelevant=(s:Story)=>/student|students|school|college|university|campus|education|educational|scholarship|fellowship|internship|intern |placement|admission|entrance exam|exam|research|scientist|laboratory|digital university|online learning|skill development|academic|faculty|teacher|विद्यार्थी|छात्र|शिक्षा|विश्वविद्यालय|कॉलेज|छात्रवृत्ति|प्रवेश|अनुसंधान/i.test(s.title+" "+(s.aiSummary||""));
const STUDENT_INTEREST_TERMS:Record<string,RegExp>={
 "breaking news":/\\b(breaking|developing|urgent alert|live updates|just announced)\\b/i,
 "banking":/\\b(bank|banking|rbi|reserve bank|lender|interest rate|loan|credit|deposit)\\b/i,
 "financial markets":/\\b(financial market|stock market|shares|equity|sensex|nifty|bond|market index|trading|investor)\\b/i,
 "law and justice":/\\b(court|judiciary|supreme court|high court|legal|law|justice|verdict|petition)\\b/i,
 "government and public policy":/\\b(public policy|policy|legislation|bill|regulation|ordinance|government scheme|parliament approval|public spending|cabinet decision)\\b/i,
 "online learning":/\\b(online learning|online course|edtech|digital learning|e-learning|virtual classroom)\\b/i,
 "robotics":/\\b(robot|robotics|automation|humanoid)\\b/i,
 "ageing and healthy living":/\\b(ageing|aging|older adults|elderly|senior citizens|healthy ageing|geriatric)\\b/i,
};
const matchesSavedInterest=(story:Story,selected:string[])=>{
 const text=story.title+" "+story.category;
 return selected.some(raw=>{
  const key=raw.toLowerCase().replace(/&/g,"and").trim();
  const rule=STUDENT_INTEREST_TERMS[key];
  if(rule)return rule.test(text);
  const words=key.split(/\\s+/).filter(word=>word.length>2);
  return words.length>0&&words.every(word=>new RegExp("\\\\b"+word.replace(/[.*+?^${}()|[\\]\\\\]/g,"\\\\const dedupeHeadlines=(items:Story[])=>{")+"\\\\b","i").test(text));
 });
};
const dedupeHeadlines=(items:Story[])=>{
 const kept:Story[]=[];
 for(const story of items){
  const words=(story.title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim().split(/\s+/).filter(x=>x.length>2));
  const duplicate=kept.some(existing=>{
   const other=existing.title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim().split(/\s+/).filter(x=>x.length>2);
   const a=new Set(words),b=new Set(other);
   const overlap=[...a].filter(x=>b.has(x)).length;
   return overlap/Math.max(1,Math.min(a.size,b.size))>=0.72;
  });
  if(!duplicate)kept.push(story);
 }
 return kept;
};
export default function StudentWorkspaces({slug,title}:{slug:"student-hub"|"campus-brief";title:string}){
 const [stories,setStories]=useState<Story[]>([]),[language,setLanguage]=useState("en"),[country,setCountry]=useState(""),[interests,setInterests]=useState<string[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[tab,setTab]=useState<Tab>("today");
 const campus=slug==="campus-brief";
 const t=COPY[language.split("-")[0]]||COPY.en;
 const loadStories=async(token:string)=>{
  const categories=campus?["Education","Science","Technology"]:["For You"];
  const results=await Promise.allSettled(categories.map(async category=>{
   const res=await fetch("/api/news?category="+encodeURIComponent(category),{headers:{Authorization:"Bearer "+token},cache:"no-store"});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||"Could not load "+category+" updates.");
   return (data.articles||[]).map((x:Record<string,unknown>)=>({id:String(x.id||x.url),title:String(x.title||""),url:String(x.url||""),publisherName:String(x.publisherName||"Publisher"),publishedAt:typeof x.publishedAt==="string"?x.publishedAt:null,category:String(x.category||category),aiSummary:typeof x.aiSummary==="string"?x.aiSummary:null} )).filter((x:Story)=>x.title&&!/^(latest news|india news|breaking news|top news|news today|latest updates)\b/i.test(x.title.trim())&&(x.url.startsWith("https://")||x.url.startsWith("http://"))) as Story[];
  }));
  const merged=new Map<string,Story>();
  for(const result of results)if(result.status==="fulfilled")for(const story of result.value)merged.set(story.url,story);
  const ordered=Array.from(merged.values()).sort((a,b)=>(b.publishedAt?Date.parse(b.publishedAt):0)-(a.publishedAt?Date.parse(a.publishedAt):0));
  return dedupeHeadlines(ordered);
 };
 useEffect(()=>{let active=true;(async()=>{try{const sb=getSupabaseBrowserClient();const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw new Error("Sign in to open your personalised student edition.");const {data:profile}=await sb.from("profiles").select("country_code,preferred_language,interests").eq("id",session.user.id).maybeSingle();const lang=typeof profile?.preferred_language==="string"?profile.preferred_language:"en";const code=typeof profile?.country_code==="string"?profile.country_code:"";const saved=Array.isArray(profile?.interests)?profile.interests.filter((x:unknown):x is string=>typeof x==="string"):[];if(active){setLanguage(lang);setCountry(code);setInterests(saved)}const rows=await loadStories(session.access_token);if(active){setStories(rows);setError(rows.length?"":(campus?"No education or student updates are available right now.":"No reports matched your saved interests across the available news desks."))}}catch(e){if(active)setError(e instanceof Error?e.message:"Could not load student updates.")}finally{if(active)setLoading(false)}})();return()=>{active=false}},[campus]);
 const relevant=useMemo(()=>campus?stories.filter(isCampusRelevant):stories.filter(story=>matchesSavedInterest(story,interests)).slice(0,30),[stories,campus,interests]);
 const filtered=useMemo(()=>tab==="opportunities"?relevant.filter(isOpportunity):tab==="learning"?relevant.filter(isLearning):tab==="all"?relevant:relevant.slice(0,campus?8:12),[relevant,tab,campus]);
 const refresh=async()=>{setBusy(true);setError("");try{const sb=getSupabaseBrowserClient();const {data:{session}}=await sb.auth.getSession();if(!session?.access_token)throw new Error("Please sign in again.");const rows=await loadStories(session.access_token);setStories(rows);if(!rows.length)setError(campus?"No education or student updates are available right now.":"No reports matched your saved interests across the available news desks.")}catch(e){setError(e instanceof Error?e.message:"Refresh failed.")}finally{setBusy(false)}};
 const tabs:Tab[] = campus?["today","opportunities","learning","all"]:["today","learning","opportunities","all"];
 const tabName=(x:Tab)=>x==="today"?t.today:x==="opportunities"?t.opportunities:x==="learning"?t.learning:t.all;
 return <section className="my-8 overflow-hidden border border-[#d8d4cc] bg-white shadow-[0_14px_40px_rgba(35,29,24,.045)]">
  <div className="border-b border-[#e8e5df] bg-[#fbfaf7] p-5 sm:p-7">
   <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a3292e]">{t.edition}</p><h2 className="mt-2 font-serif text-2xl sm:text-3xl">{campus?"Campus Brief":"Student Hub"}</h2><p className="mt-2 text-xs text-[#77736d]">Edition: {country||"—"} · Language: {language.toUpperCase()}</p></div><Link href="/preferences" className="text-xs font-bold text-[#a3292e] underline underline-offset-4">{t.edit} ↗</Link></div>
   <div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="border border-[#e5dfd5] bg-white p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-[#a3292e]">{t.campus}</p><p className="mt-2 text-sm font-semibold">{campus?t.today:t.forYou}</p><p className="mt-1 text-xs leading-5 text-[#77736d]">{campus?"Education and public-interest notices for your country.":"A student-centred mix selected from your saved interests."}</p></div><div className="border border-[#e5dfd5] bg-white p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-[#a3292e]">{t.opportunities}</p><p className="mt-2 text-sm font-semibold">{t.scholarships}</p><p className="mt-1 text-xs leading-5 text-[#77736d]">{t.jobs} · {t.scholarships}</p></div><div className="border border-[#e5dfd5] bg-white p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-[#a3292e]">{t.weekly}</p><p className="mt-2 text-sm font-semibold">{t.science}</p><p className="mt-1 text-xs leading-5 text-[#77736d]">{t.quiz} ↗</p><Link href="/daily-quiz" className="mt-2 inline-block text-[11px] font-bold text-[#a3292e] underline">{t.quiz}</Link></div></div>
   {!campus&&interests.length>0?<div className="mt-4 flex flex-wrap items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-[#77736d]">{t.forYou}:</span>{interests.slice(0,8).map(x=><span key={x} className="border border-[#e5dfd5] bg-white px-2.5 py-1 text-[10px] text-[#625f59]">{x}</span>)}</div>:null}
  </div>
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e5df] px-4 py-3 sm:px-6"><div className="flex flex-wrap gap-2">{tabs.map(x=><button key={x} onClick={()=>setTab(x)} className={"border px-3 py-2 text-[11px] font-semibold transition "+(tab===x?"border-[#171717] bg-[#171717] text-white":"border-[#d8d4cc] bg-white text-[#625f59] hover:border-[#a3292e]")}>{tabName(x)}</button>)}</div><button onClick={()=>void refresh()} disabled={busy||loading} className="text-xs font-semibold text-[#a3292e] underline disabled:opacity-50">{busy?t.loading:t.refresh}</button></div>
  <div className="p-4 sm:p-6"><div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><p className="text-[9px] font-bold uppercase tracking-[.18em] text-[#a3292e]">{campus?"STUDENT NEWS DESK":"LEARNING & DISCOVERY"}</p><h3 className="mt-1 font-serif text-xl">{tabName(tab)}</h3></div><span className="text-[10px] text-[#88837b]">{filtered.length} {language==="hi"?"रिपोर्ट":"reports"}</span></div>
   {loading?<p className="py-10 text-sm text-[#77736d]">{t.loading}</p>:null}{error?<p role="status" className="mb-4 border-l-2 border-[#a3292e] bg-[#f7f5f0] p-3 text-xs text-[#625f59]">{error}</p>:null}
   {!loading&&!filtered.length&&!error?<div className="border border-dashed border-[#d8d4cc] bg-[#fbfaf7] p-6"><p className="font-serif text-lg">{t.empty}</p><p className="mt-2 text-xs leading-5 text-[#77736d]">{tab==="opportunities"?t.notice:"Try another topic or refresh your selected edition."}</p></div>:null}
   <div className="grid gap-3 lg:grid-cols-2">{filtered.map((s,i)=><article key={s.id} className="border border-[#e8e5df] bg-[#fff] p-4 transition hover:border-[#c9b7a8]"><div className="flex items-center justify-between gap-2"><span className="text-[9px] font-bold uppercase tracking-wider text-[#a3292e]">{s.category} · {s.publisherName}</span><span className="text-[9px] text-[#88837b]">{dateLabel(s.publishedAt,language)}</span></div><h4 className="mt-3 font-serif text-lg font-semibold leading-snug">{s.title}</h4>{s.aiSummary?<p className="mt-3 line-clamp-3 text-xs leading-6 text-[#625f59]">{s.aiSummary}</p>:null}<div className="mt-4 flex items-center justify-between gap-3 border-t border-[#eee9e1] pt-3"><span className="text-[9px] font-semibold uppercase tracking-wider text-[#82796e]">{t.verified}</span><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-[#a3292e] underline underline-offset-4">{t.open} ↗</a></div></article>)}</div>
   {campus?<p className="mt-5 border-t border-[#eee9e1] pt-4 text-[10px] leading-5 text-[#77736d]">{t.notice}</p>:<div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#eee9e1] pt-4"><p className="max-w-xl text-[10px] leading-5 text-[#77736d]">{t.why}: stories are ranked for student relevance and your saved interests; publisher links remain the source of record.</p><Link href="/daily-quiz" className="text-xs font-bold text-[#a3292e] underline">{t.quiz} ↗</Link></div>}
  </div>
 </section>;
}
