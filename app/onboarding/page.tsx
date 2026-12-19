"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ensureUserProfile } from "@/lib/supabase/profile";

const COUNTRY_CODES = "AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BV BR IO VG BN BG BF BI KH CM CA CV BQ KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF KP MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS KR SS ES LK BL SH KN LC MF PM VC SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UM VI UG UA AE GB US UY UZ VU VA VE VN WF EH YE ZM ZW".split(" ");
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRIES = COUNTRY_CODES.map(code => ({ code, name: regionNames.of(code) || code })).sort((a,b) => a.name.localeCompare(b.name));
const LANGUAGES = [
  ["en","English"],["es","Español (Spanish)"],["fr","Français (French)"],["pt","Português (Portuguese)"],["de","Deutsch (German)"],["it","Italiano (Italian)"],["nl","Nederlands (Dutch)"],["ru","Русский (Russian)"],["uk","Українська (Ukrainian)"],["pl","Polski (Polish)"],["el","Ελληνικά (Greek)"],["tr","Türkçe (Turkish)"],["ar","العربية (Arabic)"],["he","עברית (Hebrew)"],["fa","فارسی (Persian)"],["ur","اردو (Urdu)"],["hi","हिन्दी (Hindi)"],["bn","বাংলা (Bengali)"],["pa","ਪੰਜਾਬੀ (Punjabi)"],["gu","ગુજરાતી (Gujarati)"],["mr","मराठी (Marathi)"],["ta","தமிழ் (Tamil)"],["te","తెలుగు (Telugu)"],["kn","ಕನ್ನಡ (Kannada)"],["ml","മലയാളം (Malayalam)"],["ne","नेपाली (Nepali)"],["si","සිංහල (Sinhala)"],["zh","中文 (Chinese)"],["ja","日本語 (Japanese)"],["ko","한국어 (Korean)"],["th","ไทย (Thai)"],["vi","Tiếng Việt (Vietnamese)"],["id","Bahasa Indonesia"],["ms","Bahasa Melayu (Malay)"],["fil","Filipino"],["sw","Kiswahili (Swahili)"],["am","አማርኛ (Amharic)"],["ha","Hausa"],["yo","Yorùbá (Yoruba)"],["zu","isiZulu (Zulu)"],["af","Afrikaans"],["az","Azərbaycan dili (Azerbaijani)"],["hy","Հայերեն (Armenian)"],["ka","ქართული (Georgian)"],["ro","Română (Romanian)"],["hu","Magyar (Hungarian)"],["sv","Svenska (Swedish)"],["no","Norsk (Norwegian)"],["da","Dansk (Danish)"],["fi","Suomi (Finnish)"],["cs","Čeština (Czech)"],["sk","Slovenčina (Slovak)"],["hr","Hrvatski (Croatian)"],["sr","Српски (Serbian)"],["bg","Български (Bulgarian)"],["ps","پښتو (Pashto)"],["my","မြန်မာ (Burmese)"],["km","ខ្មែរ (Khmer)"],["lo","ລາວ (Lao)"],["mn","Монгол (Mongolian)"],["is","Íslenska (Icelandic)"],["ga","Gaeilge (Irish)"],["cy","Cymraeg (Welsh)"],["ca","Català (Catalan)"],["eu","Euskara (Basque)"],["sq","Shqip (Albanian)"],["mk","Македонски (Macedonian)"],["uz","Oʻzbek (Uzbek)"],["kk","Қазақша (Kazakh)"],["tg","Тоҷикӣ (Tajik)"],["ky","Кыргызча (Kyrgyz)"],["so","Soomaali (Somali)"],["rw","Kinyarwanda"],["mg","Malagasy"],["sn","chiShona (Shona)"],["ny","Chichewa"],["st","Sesotho"],["xh","isiXhosa (Xhosa)"],["mi","Māori"],["sm","Gagana Samoa (Samoan)"],["to","lea fakatonga (Tongan)"],["fj","Vosa Vakaviti (Fijian)"]
] as const;
const INTERESTS = [
  "Breaking News","World News","Regional News","Local & Community News","Politics","Government & Public Policy","Elections","International Relations","Diplomacy","Law & Justice","Human Rights","Business","Global Economy","Stock Market","Financial Markets","Personal Finance","Banking","Cryptocurrency & Digital Assets","Startups","Entrepreneurship","Companies & Industry","Government Jobs","Private Jobs & Careers","Career Guidance","Education","Schools & Colleges","Higher Education","Admissions","Scholarships","Study Abroad","Competitive Exams","UPSC","SSC & Banking Exams","GATE","JEE & NEET","Technology","Artificial Intelligence","Cybersecurity","Science","Space & Astronomy","Research & Innovation","Robotics","Gaming & Esports","Health & Wellness","Public Health","Mental Wellbeing","Medical Research","Nutrition & Food Safety","Environment","Climate Change","Weather & Forecasts","Agriculture","Energy","Renewable Energy","Sports","Cricket","Football","Basketball","Tennis","Olympics & Paralympics","Entertainment","Movies & Television","Music","Books & Literature","Art & Culture","History & Heritage","Travel & Tourism","Africa","Asia-Pacific","Central Asia","East Asia","South Asia","Southeast Asia","Europe","Middle East & North Africa","North America","Latin America & Caribbean","Oceania"
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("IN");
  const [language, setLanguage] = useState("en");
  const [interests, setInterests] = useState<string[]>([]);
  const [countrySearch, setCountrySearch] = useState("");
  const [languageSearch, setLanguageSearch] = useState("");
  const [interestSearch, setInterestSearch] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/login"); return; }
      await ensureUserProfile(user);
      const { data, error: loadError } = await supabase.from("profiles").select("display_name,country_code,preferred_language,interests").eq("id", user.id).maybeSingle();
      if (!active) return;
      if (loadError) { setError("We couldn't load your profile. Please refresh and try again."); setLoading(false); return; }
      const savedInterests = Array.isArray(data?.interests) ? data.interests : [];
      const complete = Boolean(data?.display_name?.trim() && data?.country_code && data?.preferred_language);
      if (complete) { router.replace("/"); return; }
      setUserId(user.id);
      setEmail(user.email || "");
      setDisplayName(data?.display_name || (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "") || (typeof user.user_metadata?.name === "string" ? user.user_metadata.name : ""));
      setCountry(data?.country_code || "IN");
      setLanguage(data?.preferred_language || "en");
      setInterests(savedInterests);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [router]);

  const visibleCountries = useMemo(() => COUNTRIES.filter(c => (c.name + " " + c.code).toLowerCase().includes(countrySearch.toLowerCase())), [countrySearch]);
  const visibleLanguages = useMemo(() => LANGUAGES.filter(([code,name]) => (code + " " + name).toLowerCase().includes(languageSearch.toLowerCase())), [languageSearch]);
  const visibleInterests = useMemo(() => INTERESTS.filter(item => item.toLowerCase().includes(interestSearch.toLowerCase())), [interestSearch]);

  function toggleInterest(item: string) {
    setInterests(current => current.includes(item) ? current.filter(value => value !== item) : [...current, item]);
  }



  if (loading) return <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] text-sm text-stone-600">Preparing your WorldBrief account…</main>;

  const stepTitles = ["Welcome","Your profile","Your country","Your language","Your interests","Review & finish","Your briefing"];
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-4 py-8 text-[#171717] sm:py-12">
      <section className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between border-b border-stone-300 pb-5">
          <span className="font-serif text-2xl font-bold">WorldBrief<span className="text-[#a3292e]">.</span></span>
          <span className="text-xs text-stone-500">Account setup · {stepTitles[step-1]}</span>
        </div>
        <div className="mt-7 flex gap-1.5" aria-label={"Step " + step + " of 7"}>
          {stepTitles.map((title,index)=><div key={title} className={"h-1.5 flex-1 rounded-full " + (index < step ? "bg-[#a3292e]" : "bg-stone-200")} />)}
        </div>
        <p className="mt-3 text-right text-xs text-stone-500">STEP {step} OF 7</p>
        <form onSubmit={event => event.preventDefault()} className="mt-8 rounded-2xl border border-stone-300 bg-[#eeece6] p-5 shadow-sm sm:p-9">
          {step === 1 && <><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">Welcome aboard</p><h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">Your world. Your perspective.</h1><p className="mt-5 max-w-xl text-sm leading-7 text-stone-600">Let's set up your WorldBrief account. Tell us where you read from, which language you prefer and what matters to you. It only takes a few steps.</p><div className="mt-7 grid gap-3 sm:grid-cols-3">{[["01","Your profile"],["02","Country & language"],["03","Your interests"]].map(([n,t])=><div key={n} className="border-t-2 border-[#a3292e] bg-[#f7f5f0] p-4"><span className="font-serif text-xl text-[#a3292e]">{n}</span><p className="mt-2 text-sm font-semibold">{t}</p></div>)}</div></>}
          {step === 2 && <><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">Personal profile</p><h1 className="mt-3 font-serif text-4xl">What should we call you?</h1><p className="mt-3 text-sm leading-6 text-stone-600">This name appears in your WorldBrief account. Your sign-in email stays private to your account.</p><label className="mt-7 block text-sm font-semibold">Display name<input autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={80} required placeholder="Your name" className="mt-2 w-full rounded-xl border border-stone-300 px-4 py-3 font-normal outline-none focus:border-[#a3292e]" /></label><p className="mt-3 break-all text-xs text-stone-500">Signed in as {email}</p></>}
          {step === 3 && <><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">Your edition</p><h1 className="mt-3 font-serif text-4xl">Where are you reading from?</h1><p className="mt-3 text-sm text-stone-600">Choose your country or territory for local and regional context.</p><input value={countrySearch} onChange={e=>setCountrySearch(e.target.value)} placeholder="Search countries…" className="mt-6 w-full rounded-xl border border-stone-300 px-4 py-3 text-sm" /><div className="mt-3 max-h-72 space-y-1 overflow-y-auto">{visibleCountries.map(c=><button type="button" key={c.code} onClick={()=>setCountry(c.code)} className={"flex w-full items-center justify-between rounded-lg px-4 py-3 text-left text-sm " + (country===c.code ? "bg-[#f7e9e7] font-semibold text-[#842126] ring-1 ring-[#a3292e]" : "hover:bg-[#eeece6]")}>{c.name}<span>{country===c.code ? "✓" : ""}</span></button>)}</div></>}
          {step === 4 && <><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">Reading preference</p><h1 className="mt-3 font-serif text-4xl">Which language do you prefer?</h1><p className="mt-3 text-sm text-stone-600">Choose the language you'd like WorldBrief to use when supported.</p><input value={languageSearch} onChange={e=>setLanguageSearch(e.target.value)} placeholder="Search languages…" className="mt-6 w-full rounded-xl border border-stone-300 px-4 py-3 text-sm" /><div className="mt-3 max-h-72 space-y-1 overflow-y-auto">{visibleLanguages.map(([code,name])=><button type="button" key={code} onClick={()=>setLanguage(code)} className={"flex w-full items-center justify-between rounded-lg px-4 py-3 text-left text-sm " + (language===code ? "bg-[#f7e9e7] font-semibold text-[#842126] ring-1 ring-[#a3292e]" : "hover:bg-[#eeece6]")}>{name}<span>{language===code ? "✓" : ""}</span></button>)}</div></>}
          {step === 5 && <><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">Build your feed</p><h1 className="mt-3 font-serif text-4xl">What are you interested in?</h1><p className="mt-3 text-sm text-stone-600">Select topics to personalise your briefing. You can also continue without selecting any; WorldBrief will show your general news edition.</p><div className="mt-4 rounded-full bg-stone-100 px-4 py-2 text-sm font-semibold">{interests.length} interests selected</div><input value={interestSearch} onChange={e=>setInterestSearch(e.target.value)} placeholder="Search topics…" className="mt-4 w-full rounded-xl border border-stone-300 px-4 py-3 text-sm" /><div className="mt-4 grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">{visibleInterests.map(item=><button type="button" key={item} aria-pressed={interests.includes(item)} onClick={()=>toggleInterest(item)} className={"min-h-11 rounded-lg border px-3 py-2 text-left text-xs font-medium " + (interests.includes(item) ? "border-[#a3292e] bg-[#f7e9e7] text-[#842126]" : "border-stone-200 hover:border-stone-400")}>{interests.includes(item) ? "✓ " : "+ "}{item}</button>)}</div></>}
          {step === 6 && <><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">Almost there</p><h1 className="mt-3 font-serif text-4xl">Your WorldBrief is taking shape.</h1><p className="mt-3 text-sm leading-6 text-stone-600">Review your choices. You can change them any time from your account menu.</p><div className="mt-6 divide-y divide-stone-200 border-y border-stone-200">{[["Name",displayName],["Country",COUNTRIES.find(c=>c.code===country)?.name || country],["Language",LANGUAGES.find(([code])=>code===language)?.[1] || language],["Interests",interests.length ? interests.join(", ") : "No topics selected — General news edition"]].map(([label,value])=><div key={label} className="py-4"><p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{label}</p><p className="mt-1 break-words text-sm font-medium">{value}</p></div>)}</div></>}
          {step === 7 && <><p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">Setup complete</p><h1 className="mt-3 font-serif text-4xl">Your briefing starts here.</h1><p className="mt-4 text-sm leading-7 text-stone-600">Your profile and preferences are saved. Your homepage will use these choices as your personal starting point. If you selected no topics, you will still receive the latest news across every desk, including major public-interest updates.</p><div className="mt-6 rounded-xl bg-[#f7f5f0] p-5"><p className="font-semibold">Your setup is complete.</p><p className="mt-2 text-sm text-stone-600">Country: {COUNTRIES.find(c=>c.code===country)?.name || country} · Language: {LANGUAGES.find(([code])=>code===language)?.[1] || language} · {interests.length ? `${interests.length} interests` : "General edition"}</p></div></>}
          {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button type="button" disabled={step===1 || saving} onClick={()=>{setError("");setStep(s=>s-1);}} className="rounded-full border border-stone-300 px-6 py-3 text-sm font-semibold disabled:invisible">Back</button>
            {step < 6 ? <button type="button" onClick={()=>{setError(""); if(step===2 && !displayName.trim()){setError("Please enter your display name.");return;} setStep(s=>s+1);}} className="rounded-full bg-[#a3292e] px-7 py-3 text-sm font-semibold text-white">Continue</button> : step===6 ? <button type="button" disabled={saving} onClick={async()=>{setSaving(true);setError("");const supabase=getSupabaseBrowserClient();const {error:saveError}=await supabase.from("profiles").update({display_name:displayName.trim(),country_code:country,preferred_language:language,interests}).eq("id",userId);setSaving(false);if(saveError){setError("Your setup couldn't be saved. Please try again.");return;}setStep(7);}} className="rounded-full bg-[#a3292e] px-7 py-3 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Saving…" : "Complete setup"}</button> : <button type="button" onClick={()=>router.replace("/")} className="rounded-full bg-[#a3292e] px-7 py-3 text-sm font-semibold text-white">Open my homepage ↗</button>}
          </div>
        </form>
        <p className="mt-5 text-center text-xs leading-5 text-stone-500">Your preferences are saved to your account. You can update them later.</p>
      </section>
    </main>
  );
}
