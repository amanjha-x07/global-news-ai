"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ensureUserProfile } from "@/lib/supabase/profile";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [language, setLanguage] = useState("en");
  const [interests, setInterests] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const supabase = getSupabaseBrowserClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }
      const currentUser = authData.user;
      await ensureUserProfile(currentUser);
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("display_name,country_code,preferred_language,interests")
        .eq("id", currentUser.id)
        .single();
      if (!active) return;
      setUser(currentUser);
      if (profileError) {
        setError("Your account is signed in, but profile details could not be loaded. Please refresh.");
      } else {
        const metadataName =
          (typeof currentUser.user_metadata?.full_name === "string" && currentUser.user_metadata.full_name) ||
          (typeof currentUser.user_metadata?.name === "string" && currentUser.user_metadata.name) || "";
        setName(data.display_name || metadataName);
        setCountryCode((data.country_code || "").trim());
        setLanguage(data.preferred_language || "en");
        setInterests((data.interests || []).join(", "));
      }
      setLoading(false);
    }
    void loadProfile();
    return () => { active = false; };
  }, [router]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSaving(true); setMessage(""); setError("");
    const code = countryCode.trim().toUpperCase();
    if (code && !/^[A-Z]{2}$/.test(code)) {
      setError("Country code must contain exactly 2 letters (for example, IN).");
      setSaving(false);
      return;
    }
    const { error: saveError } = await getSupabaseBrowserClient()
      .from("profiles")
      .update({
        display_name: name.trim() || null,
        country_code: code || null,
        preferred_language: language,
        interests: interests.split(",").map((item) => item.trim()).filter(Boolean)
      })
      .eq("id", user.id);
    setSaving(false);
    if (saveError) setError(saveError.message);
    else setMessage("Your profile has been saved.");
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">Loading your profile…</main>;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <section className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm font-semibold text-blue-700">← Back to WorldBrief</Link>
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-blue-700">Your account</p>
          <h1 className="mt-2 text-3xl font-black">My Profile</h1>
          <p className="mt-2 text-sm text-slate-500">View and update the details connected to your WorldBrief account.</p>
          <div className="mt-6 rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Signed in with</p>
            <p className="mt-1 break-all font-semibold">{user?.email}</p>
          </div>
          <form onSubmit={saveProfile} className="mt-6 space-y-5">
            <label className="block text-sm font-semibold">Display name
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600" placeholder="Your name" />
            </label>
            <label className="block text-sm font-semibold">Country code
              <input value={countryCode} onChange={(e) => setCountryCode(e.target.value)} maxLength={2} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal uppercase outline-none focus:border-blue-600" placeholder="IN" />
              <span className="mt-1 block text-xs font-normal text-slate-500">Use a 2-letter country code, for example IN for India.</span>
            </label>
            <label className="block text-sm font-semibold">Preferred language
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-normal">
                <option value="en">English</option><option value="hi">Hindi</option><option value="bn">Bengali</option><option value="ta">Tamil</option><option value="te">Telugu</option><option value="mr">Marathi</option><option value="ur">Urdu</option>
              </select>
            </label>
            <label className="block text-sm font-semibold">News interests
              <textarea value={interests} onChange={(e) => setInterests(e.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600" placeholder="Technology, Business, Science" />
              <span className="mt-1 block text-xs font-normal text-slate-500">Separate interests with commas.</span>
            </label>
            {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={saving} className="w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 disabled:opacity-60">{saving ? "Saving…" : "Save profile"}</button>
          </form>
        </div>
      </section>
    </main>
  );
}
