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
    setMessage(error ? "Could not save your region settings. Please try again." : "Your language and region settings have been saved.");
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
          <label className="block text-sm font-semibold">Country or territory
            <input value={countrySearch} onChange={e=>setCountrySearch(e.target.value)} placeholder="Search country or region…" className="mt-2 block w-full rounded-xl border border-stone-300 bg-[#eeece6] px-4 py-3 font-normal" />
            <select value={country} onChange={e=>setCountry(e.target.value)} size={Math.min(8, Math.max(4, filteredCountries.length))} className="mt-2 block w-full rounded-xl border border-stone-300 bg-[#eeece6] px-4 py-3">
              {filteredCountries.map(([code,name])=><option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Preferred language
            <input value={languageSearch} onChange={e=>setLanguageSearch(e.target.value)} placeholder="Search language…" className="mt-2 block w-full rounded-xl border border-stone-300 bg-[#eeece6] px-4 py-3 font-normal" />
            <select value={language} onChange={e=>setLanguage(e.target.value)} size={Math.min(8, Math.max(4, filteredLanguages.length))} className="mt-2 block w-full rounded-xl border border-stone-300 bg-[#eeece6] px-4 py-3">
              {filteredLanguages.map(([code,name])=><option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          <p className="rounded-xl border border-stone-300 bg-[#eeece6] p-4 text-sm leading-6 text-stone-600">The country setting selects your edition; the language setting records your reading preference. Translating every page and providing news in every listed language still depends on the product’s translation and publisher-content integrations.</p>
          {message&&<p role="status" className="rounded-lg bg-[#eeece6] p-3 text-sm">{message}</p>}
          <button disabled={saving} className="w-full rounded-full bg-[#a3292e] px-6 py-3 font-semibold text-white hover:bg-[#842126] disabled:opacity-60">{saving?"Saving…":"Save changes"}</button>
        </form>
      </section>
    </main>
  );
}
