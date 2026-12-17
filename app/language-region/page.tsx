"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const COUNTRY_CODES = "AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BV BR IO VG BN BG BF BI KH CM CA CV BQ KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF KP MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS KR SS ES LK BL SH KN LC MF PM VC SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UM VI UG UA AE GB US UY UZ VU VA VE VN WF EH YE ZM ZW".split(" ");
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRIES = COUNTRY_CODES.map(code => [code, regionNames.of(code) || code] as const).sort((a,b) => a[1].localeCompare(b[1]));

const LANGUAGES = [
  ["en","English"],["es","Español (Spanish)"],["fr","Français (French)"],["pt","Português (Portuguese)"],["de","Deutsch (German)"],["it","Italiano (Italian)"],["nl","Nederlands (Dutch)"],["ru","Русский (Russian)"],["uk","Українська (Ukrainian)"],["pl","Polski (Polish)"],["el","Ελληνικά (Greek)"],["tr","Türkçe (Turkish)"],["ar","العربية (Arabic)"],["he","עברית (Hebrew)"],["fa","فارسی (Persian)"],["ur","اردو (Urdu)"],["hi","हिन्दी (Hindi)"],["bn","বাংলা (Bengali)"],["pa","ਪੰਜਾਬੀ (Punjabi)"],["gu","ગુજરાતી (Gujarati)"],["mr","मराठी (Marathi)"],["ta","தமிழ் (Tamil)"],["te","తెలుగు (Telugu)"],["kn","ಕನ್ನಡ (Kannada)"],["ml","മലയാളം (Malayalam)"],["ne","नेपाली (Nepali)"],["si","සිංහල (Sinhala)"],["zh","中文 (Chinese)"],["ja","日本語 (Japanese)"],["ko","한국어 (Korean)"],["th","ไทย (Thai)"],["vi","Tiếng Việt (Vietnamese)"],["id","Bahasa Indonesia"],["ms","Bahasa Melayu (Malay)"],["fil","Filipino"],["sw","Kiswahili (Swahili)"],["am","አማርኛ (Amharic)"],["ha","Hausa"],["yo","Yorùbá (Yoruba)"],["zu","isiZulu (Zulu)"],["af","Afrikaans"],["az","Azərbaycan dili (Azerbaijani)"],["hy","Հայերեն (Armenian)"],["ka","ქართული (Georgian)"],["ro","Română (Romanian)"],["hu","Magyar (Hungarian)"],["sv","Svenska (Swedish)"],["no","Norsk (Norwegian)"],["da","Dansk (Danish)"],["fi","Suomi (Finnish)"],["cs","Čeština (Czech)"],["sk","Slovenčina (Slovak)"],["hr","Hrvatski (Croatian)"],["sr","Српски (Serbian)"],["bg","Български (Bulgarian)"],["ps","پښتو (Pashto)"],["my","မြန်မာ (Burmese)"],["km","ខ្មែរ (Khmer)"],["lo","ລາວ (Lao)"],["mn","Монгол (Mongolian)"],["is","Íslenska (Icelandic)"],["ga","Gaeilge (Irish)"],["cy","Cymraeg (Welsh)"],["ca","Català (Catalan)"],["eu","Euskara (Basque)"],["sq","Shqip (Albanian)"],["mk","Македонски (Macedonian)"],["uz","Oʻzbek (Uzbek)"],["kk","Қазақша (Kazakh)"],["tg","Тоҷикӣ (Tajik)"],["ky","Кыргызча (Kyrgyz)"],["so","Soomaali (Somali)"],["rw","Kinyarwanda"],["mg","Malagasy"],["sn","chiShona (Shona)"],["ny","Chichewa"],["st","Sesotho"],["xh","isiXhosa (Xhosa)"],["mi","Māori"],["sm","Gagana Samoa (Samoan)"],["to","lea fakatonga (Tongan)"],["fj","Vosa Vakaviti (Fijian)"]
] as const;

export default function LanguageRegionPage() {
  const router = useRouter();
  const [country, setCountry] = useState("IN");
  const [language, setLanguage] = useState("en");
  const [countrySearch, setCountrySearch] = useState("");
  const [languageSearch, setLanguageSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [countryOpen, setCountryOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const filteredCountries = useMemo(() => COUNTRIES.filter(([code,name]) => `${name} ${code}`.toLowerCase().includes(countrySearch.toLowerCase())), [countrySearch]);
  const filteredLanguages = useMemo(() => LANGUAGES.filter(([code,name]) => `${name} ${code}`.toLowerCase().includes(languageSearch.toLowerCase())), [languageSearch]);

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/login"); return; }
      const { data } = await supabase.from("profiles").select("country_code,preferred_language").eq("id", user.id).maybeSingle();
      if (active) { setCountry(data?.country_code || "IN"); setLanguage(data?.preferred_language || "en"); setLoading(false); }
    })();
    return () => { active = false; };
  }, [router]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setMessage("");
    const supabase = getSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); router.replace("/login"); return; }
    const { error } = await supabase.from("profiles").update({ country_code: country, preferred_language: language }).eq("id", user.id);
    setSaving(false);
    if (error) { setMessage("Could not save your region settings. Please try again."); return; }
    setMessage("Saved successfully. Returning to WorldBrief…");
    window.setTimeout(() => router.replace("/"), 650);
  }

  if (loading) return <main className="min-h-screen bg-[#f7f5f0] p-8 text-slate-900">Loading language and region…</main>;
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-4 py-8 text-slate-900 sm:py-14">
      <section className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-semibold text-[#a3292e]">← Back to WorldBrief</Link>
        <header className="mt-8 border-b border-stone-300 pb-6">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">YOUR ACCOUNT</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Language & Region</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-stone-600">Choose any supported country or territory and your preferred reading language. Your choices belong to your account, not just this device.</p>
        </header>
        <form onSubmit={save} className="space-y-6 py-8">
          <section className="rounded-2xl border border-stone-300 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#a3292e]">01 · Your edition</p><h2 className="mt-1 font-serif text-2xl">Where should your news come from?</h2><p className="mt-1 text-sm text-stone-500">Choose the country or territory you want WorldBrief to focus on.</p></div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f7e9e8] text-lg">🌍</span>
            </div>
            <div className="mt-5">
              <label htmlFor="country-search" className="text-sm font-semibold">Country or territory</label>
              <button type="button" onClick={() => { setCountryOpen(!countryOpen); setLanguageOpen(false); }} className="mt-2 flex min-h-14 w-full items-center justify-between rounded-xl border border-stone-300 bg-[#faf9f6] px-4 text-left hover:border-[#a3292e]">
                <span><span className="block text-[10px] uppercase tracking-wider text-stone-500">Selected country</span><span className="font-semibold">{COUNTRIES.find(([code])=>code===country)?.[1] || country}</span></span><span className="text-xl text-[#a3292e]">{countryOpen ? "⌃" : "⌄"}</span>
              </button>
              {countryOpen && <div className="mt-2 rounded-xl border border-stone-300 bg-[#faf9f6] p-3">
                <input id="country-search" autoFocus value={countrySearch} onChange={e=>setCountrySearch(e.target.value)} placeholder="Type to find a country…" className="w-full rounded-lg border border-stone-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#a3292e]" />
                <div role="listbox" aria-label="Countries" className="mt-2 max-h-56 overflow-y-auto">
                  {filteredCountries.map(([code,name])=><button type="button" role="option" aria-selected={country===code} key={code} onClick={()=>{setCountry(code);setCountrySearch("");setCountryOpen(false);}} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm hover:bg-[#eeece6] ${country===code?"bg-[#f7e9e8] font-bold text-[#8f252a]":""}`}><span>{name}</span>{country===code&&<span>✓</span>}</button>)}
                  {filteredCountries.length===0&&<p className="px-3 py-4 text-sm text-stone-500">No matching country found.</p>}
                </div>
              </div>}
            </div>
          </section>
          <section className="rounded-2xl border border-stone-300 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#a3292e]">02 · Reading preference</p><h2 className="mt-1 font-serif text-2xl">Choose your language</h2><p className="mt-1 text-sm text-stone-500">This saves your preferred reading language. Full translation coverage depends on available integrations.</p></div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f7e9e8] text-lg">文</span>
            </div>
            <div className="mt-5">
              <label className="text-sm font-semibold">Preferred language</label>
              <button type="button" onClick={() => { setLanguageOpen(!languageOpen); setCountryOpen(false); }} className="mt-2 flex min-h-14 w-full items-center justify-between rounded-xl border border-stone-300 bg-[#faf9f6] px-4 text-left hover:border-[#a3292e]">
                <span><span className="block text-[10px] uppercase tracking-wider text-stone-500">Selected language</span><span className="font-semibold">{LANGUAGES.find(([code])=>code===language)?.[1] || language}</span></span><span className="text-xl text-[#a3292e]">{languageOpen ? "⌃" : "⌄"}</span>
              </button>
              {languageOpen && <div className="mt-2 rounded-xl border border-stone-300 bg-[#faf9f6] p-3">
                <input autoFocus value={languageSearch} onChange={e=>setLanguageSearch(e.target.value)} placeholder="Search 80+ languages…" className="w-full rounded-lg border border-stone-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#a3292e]" />
                <div role="listbox" aria-label="Languages" className="mt-2 max-h-56 overflow-y-auto">
                  {filteredLanguages.map(([code,name])=><button type="button" role="option" aria-selected={language===code} key={code} onClick={()=>{setLanguage(code);setLanguageSearch("");setLanguageOpen(false);}} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm hover:bg-[#eeece6] ${language===code?"bg-[#f7e9e8] font-bold text-[#8f252a]":""}`}><span>{name}</span>{language===code&&<span>✓</span>}</button>)}
                  {filteredLanguages.length===0&&<p className="px-3 py-4 text-sm text-stone-500">No matching language found.</p>}
                </div>
              </div>}
            </div>
          </section>
          <div className="rounded-xl border border-[#d8d4cc] bg-[#eeece6] p-4 text-sm leading-6 text-stone-600"><strong className="text-stone-800">Good to know</strong><p className="mt-1">Your country selects the edition; your language is saved as a reading preference. Not every publisher currently provides content in every language.</p></div>
          {message&&<p role="status" className={`rounded-lg p-3 text-sm ${message.startsWith("Saved")?"bg-emerald-50 text-emerald-800":"bg-[#f7e9e8] text-[#842126]"}`}>{message}</p>}
          <button disabled={saving} className="w-full rounded-full bg-[#a3292e] px-6 py-4 font-semibold text-white shadow-sm transition hover:bg-[#842126] disabled:opacity-60">{saving?"Saving your preferences…":"Save preferences & return to WorldBrief →"}</button>
          <p className="text-center text-xs text-stone-500">Your changes are saved to your account and apply across devices.</p>
        </form>
      </section>
    </main>
  );
}
