"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ensureUserProfile } from "@/lib/supabase/profile";

const LANGUAGES = [
  { value: "en", label: "English" }, { value: "hi", label: "हिन्दी" },
  { value: "bn", label: "বাংলা" }, { value: "ta", label: "தமிழ்" },
  { value: "te", label: "తెలుగు" }, { value: "mr", label: "मराठी" },
  { value: "ur", label: "اردو" }
];
const COUNTRIES = [
  ["IN","India"],["US","United States"],["GB","United Kingdom"],["CA","Canada"],
  ["AU","Australia"],["BD","Bangladesh"],["PK","Pakistan"],["NP","Nepal"],
  ["LK","Sri Lanka"],["AE","United Arab Emirates"],["SG","Singapore"],["Other","Other"]
] as const;
const INTERESTS = [
  "Politics","Business","Economy","Stock Market","Technology","Artificial Intelligence",
  "Science","Education","Government Jobs","Competitive Exams","Current Affairs",
  "International Relations","Startups","Sports","Entertainment","Health","Environment",
  "Climate","Agriculture","Defence","Space","Travel","Lifestyle"
];
const COPY: Record<string, Record<string,string>> = {
  en: {back:"Back to WorldBrief",eyebrow:"YOUR ACCOUNT",title:"My profile",sub:"Personalise your WorldBrief experience.",account:"Account",email:"Email address",name:"Display name",country:"Country",language:"Preferred language",interests:"Choose your interests",hint:"Select as many topics as you like. We'll use these to personalise your feed.",save:"Save changes",saving:"Saving…",success:"Your profile has been saved.",error:"Could not save your profile. Please try again.",loading:"Loading profile…",selected:"selected",privacy:"Your profile details are private to your account.",empty:"Choose at least one topic or leave this blank.",countryPlaceholder:"Select your country"},
  hi: {back:"WorldBrief पर वापस जाएँ",eyebrow:"आपका अकाउंट",title:"मेरी प्रोफ़ाइल",sub:"WorldBrief को अपनी पसंद के अनुसार बनाएँ।",account:"अकाउंट",email:"ईमेल पता",name:"दिखने वाला नाम",country:"देश",language:"पसंदीदा भाषा",interests:"अपनी रुचियाँ चुनें",hint:"जितने चाहें विषय चुनें। इनके आधार पर आपकी न्यूज़ फ़ीड तैयार होगी।",save:"बदलाव सेव करें",saving:"सेव हो रहा है…",success:"आपकी प्रोफ़ाइल सेव हो गई है।",error:"प्रोफ़ाइल सेव नहीं हो सकी। दोबारा कोशिश करें।",loading:"प्रोफ़ाइल लोड हो रही है…",selected:"चुने गए",privacy:"आपकी प्रोफ़ाइल जानकारी केवल आपके अकाउंट के लिए है।",empty:"कम से कम एक विषय चुनें या खाली छोड़ें।",countryPlaceholder:"अपना देश चुनें"},
  bn: {back:"WorldBrief-এ ফিরে যান",eyebrow:"আপনার অ্যাকাউন্ট",title:"আমার প্রোফাইল",sub:"আপনার পছন্দ অনুযায়ী WorldBrief সাজান।",account:"অ্যাকাউন্ট",email:"ইমেল ঠিকানা",name:"প্রদর্শিত নাম",country:"দেশ",language:"পছন্দের ভাষা",interests:"আপনার আগ্রহ বেছে নিন",hint:"একাধিক বিষয় বেছে নিতে পারেন। এগুলো আপনার সংবাদ ফিড সাজাবে।",save:"পরিবর্তন সংরক্ষণ",saving:"সংরক্ষণ হচ্ছে…",success:"প্রোফাইল সংরক্ষিত হয়েছে।",error:"প্রোফাইল সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।",loading:"প্রোফাইল লোড হচ্ছে…",selected:"নির্বাচিত",privacy:"আপনার প্রোফাইলের তথ্য আপনার অ্যাকাউন্টেই সীমাবদ্ধ।",empty:"বিষয় বেছে নিন অথবা ফাঁকা রাখুন।",countryPlaceholder:"দেশ বেছে নিন"},
  ta: {back:"WorldBrief-க்கு திரும்பு",eyebrow:"உங்கள் கணக்கு",title:"என் சுயவிவரம்",sub:"உங்கள் விருப்பத்திற்கு ஏற்ப WorldBrief-ஐ அமைக்கவும்.",account:"கணக்கு",email:"மின்னஞ்சல்",name:"காட்சிப் பெயர்",country:"நாடு",language:"விருப்ப மொழி",interests:"விருப்பங்களைத் தேர்ந்தெடுக்கவும்",hint:"பல தலைப்புகளைத் தேர்ந்தெடுக்கலாம். உங்கள் செய்தி ஊட்டம் இதன்படி அமைக்கப்படும்.",save:"மாற்றங்களைச் சேமி",saving:"சேமிக்கிறது…",success:"சுயவிவரம் சேமிக்கப்பட்டது.",error:"சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.",loading:"ஏற்றுகிறது…",selected:"தேர்ந்தெடுக்கப்பட்டது",privacy:"உங்கள் சுயவிவரத் தகவல் உங்கள் கணக்கிற்கு மட்டுமே.",empty:"தலைப்புகளைத் தேர்ந்தெடுக்கவும் அல்லது காலியாக விடவும்.",countryPlaceholder:"நாட்டைத் தேர்ந்தெடுக்கவும்"},
  te: {back:"WorldBrief కు తిరిగి వెళ్లండి",eyebrow:"మీ ఖాతా",title:"నా ప్రొఫైల్",sub:"మీ అభిరుచులకు అనుగుణంగా WorldBrief ను మార్చండి.",account:"ఖాతా",email:"ఈమెయిల్",name:"ప్రదర్శన పేరు",country:"దేశం",language:"ప్రాధాన్య భాష",interests:"మీ ఆసక్తులను ఎంచుకోండి",hint:"మీకు నచ్చినన్ని అంశాలను ఎంచుకోండి. వీటితో మీ వార్తల ఫీడ్ వ్యక్తిగతీకరించబడుతుంది.",save:"మార్పులను సేవ్ చేయండి",saving:"సేవ్ అవుతోంది…",success:"ప్రొఫైల్ సేవ్ అయింది.",error:"సేవ్ కాలేదు. మళ్లీ ప్రయత్నించండి.",loading:"ప్రొఫైల్ లోడ్ అవుతోంది…",selected:"ఎంచుకున్నారు",privacy:"మీ ప్రొఫైల్ వివరాలు మీ ఖాతాకే పరిమితం.",empty:"అంశాలను ఎంచుకోండి లేదా ఖాళీగా ఉంచండి.",countryPlaceholder:"దేశాన్ని ఎంచుకోండి"},
  mr: {back:"WorldBrief वर परत जा",eyebrow:"तुमचे खाते",title:"माझे प्रोफाइल",sub:"तुमच्या आवडीनुसार WorldBrief तयार करा.",account:"खाते",email:"ईमेल पत्ता",name:"दर्शवले जाणारे नाव",country:"देश",language:"प्राधान्य भाषा",interests:"तुमच्या आवडी निवडा",hint:"हवे तितके विषय निवडा. त्यानुसार तुमची बातम्यांची फीड वैयक्तिक केली जाईल.",save:"बदल जतन करा",saving:"जतन होत आहे…",success:"प्रोफाइल जतन झाले.",error:"जतन करता आले नाही. पुन्हा प्रयत्न करा.",loading:"प्रोफाइल लोड होत आहे…",selected:"निवडले",privacy:"तुमची प्रोफाइल माहिती तुमच्या खात्यापुरतीच आहे.",empty:"विषय निवडा किंवा रिकामे ठेवा.",countryPlaceholder:"देश निवडा"},
  ur: {back:"WorldBrief پر واپس جائیں",eyebrow:"آپ کا اکاؤنٹ",title:"میری پروفائل",sub:"WorldBrief کو اپنی پسند کے مطابق بنائیں۔",account:"اکاؤنٹ",email:"ای میل",name:"دکھایا جانے والا نام",country:"ملک",language:"پسندیدہ زبان",interests:"اپنی دلچسپیاں منتخب کریں",hint:"جتنے چاہیں موضوعات منتخب کریں۔ آپ کی نیوز فیڈ اسی کے مطابق ہوگی۔",save:"تبدیلیاں محفوظ کریں",saving:"محفوظ ہو رہا ہے…",success:"آپ کی پروفائل محفوظ ہو گئی۔",error:"پروفائل محفوظ نہیں ہو سکی۔ دوبارہ کوشش کریں۔",loading:"پروفائل لوڈ ہو رہی ہے…",selected:"منتخب",privacy:"آپ کی پروفائل کی تفصیلات صرف آپ کے اکاؤنٹ کے لیے ہیں۔",empty:"موضوعات منتخب کریں یا خالی چھوڑ دیں۔",countryPlaceholder:"اپنا ملک منتخب کریں"}
};

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [countryCode, setCountryCode] = useState("IN");
  const [language, setLanguage] = useState("en");
  const [interests, setInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const t = useMemo(() => (key: string) => COPY[language]?.[key] || COPY.en[key] || key, [language]);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const supabase = getSupabaseBrowserClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) { router.replace("/login"); return; }
      const currentUser = authData.user;
      try {
        await ensureUserProfile(currentUser);
        const { data, error: profileError } = await supabase.from("profiles")
          .select("display_name,country_code,preferred_language,interests").eq("id", currentUser.id).single();
        if (!active) return;
        setUser(currentUser);
        if (profileError) throw profileError;
        const metadataName = (typeof currentUser.user_metadata?.full_name === "string" && currentUser.user_metadata.full_name) ||
          (typeof currentUser.user_metadata?.name === "string" && currentUser.user_metadata.name) || "";
        setName(data.display_name || metadataName);
        setCountryCode((data.country_code || "IN").trim());
        setLanguage(data.preferred_language || "en");
        setInterests(data.interests || []);
      } catch {
        if (active) { setUser(currentUser); setError("Profile details could not be loaded. Please refresh."); }
      } finally { if (active) setLoading(false); }
    }
    void loadProfile();
    return () => { active = false; };
  }, [router]);

  function toggleInterest(topic: string) {
    setInterests(current => current.includes(topic) ? current.filter(item => item !== topic) : [...current, topic]);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSaving(true); setMessage(""); setError("");
    const { data, error: saveError } = await getSupabaseBrowserClient().from("profiles")
      .update({ display_name: name.trim() || null, country_code: countryCode || null,
        preferred_language: language, interests }).eq("id", user.id)
      .select("display_name,country_code,preferred_language,interests").single();
    setSaving(false);
    if (saveError || !data) { setError(saveError?.message || COPY.en.error); return; }
    setName(data.display_name || "");
    setCountryCode((data.country_code || "IN").trim());
    setInterests(data.interests || []);
    setMessage(t("success"));
    window.dispatchEvent(new CustomEvent("worldbrief-profile-updated", { detail: { displayName: data.display_name } }));
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">{t("loading")}</main>;

  return (
    <main className="min-h-screen bg-[#080d19] px-4 py-8 text-slate-100 sm:py-12">
      <section className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-semibold text-red-400 hover:text-red-300">← {t("back")}</Link>
        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl">
          <div className="border-b border-slate-700 bg-gradient-to-r from-slate-900 via-slate-900 to-red-950/50 p-6 sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[.22em] text-red-400">{t("eyebrow")}</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{t("title")}</h1>
            <p className="mt-2 text-sm text-slate-400">{t("sub")}</p>
          </div>
          <form onSubmit={saveProfile} className="space-y-7 p-6 sm:p-9">
            <section>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">{t("account")}</h2>
              <div className="mt-3 rounded-2xl border border-slate-700 bg-slate-800/70 p-4">
                <p className="text-xs text-slate-400">{t("email")}</p>
                <p className="mt-1 break-all font-semibold">{user?.email}</p>
              </div>
            </section>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold">{t("name")}
                <input value={name} onChange={e => setName(e.target.value)} maxLength={80} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-white outline-none focus:border-red-400" placeholder="Your name" />
              </label>
              <label className="block text-sm font-semibold">{t("country")}
                <select value={countryCode} onChange={e => setCountryCode(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-white">
                  {COUNTRIES.map(([code,label]) => <option key={code} value={code === "Other" ? "" : code}>{label}</option>)}
                </select>
              </label>
            </div>
            <label className="block text-sm font-semibold">{t("language")}
              <select value={language} onChange={e => setLanguage(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-white">
                {LANGUAGES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
              <span className="mt-2 block text-xs font-normal text-slate-400">The profile screen updates immediately. Other app sections and translated news need their own localisation/content support.</span>
            </label>
            <section>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="text-sm font-bold">{t("interests")}</h2>
                <span className="text-xs text-red-300">{interests.length} {t("selected")}</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{t("hint")}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {INTERESTS.map(topic => {
                  const active = interests.includes(topic);
                  return <button key={topic} type="button" aria-pressed={active} onClick={() => toggleInterest(topic)}
                    className={`rounded-xl border px-3 py-3 text-left text-sm font-medium transition ${active ? "border-red-400 bg-red-500/15 text-red-200" : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500"}`}>
                    <span className="mr-2 inline-block w-4">{active ? "✓" : "+"}</span>{topic}
                  </button>;
                })}
              </div>
            </section>
            {message && <p role="status" className="rounded-xl border border-emerald-700 bg-emerald-950/60 p-3 text-sm text-emerald-300">{message}</p>}
            {error && <p role="alert" className="rounded-xl border border-red-800 bg-red-950/60 p-3 text-sm text-red-300">{error}</p>}
            <button disabled={saving} className="w-full rounded-xl bg-red-600 px-5 py-3.5 font-bold text-white transition hover:bg-red-500 disabled:opacity-60">{saving ? t("saving") : t("save")}</button>
            <p className="text-center text-xs text-slate-500">{t("privacy")}</p>
          </form>
        </div>
      </section>
    </main>
  );
}
