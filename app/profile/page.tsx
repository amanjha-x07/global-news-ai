"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ensureUserProfile } from "@/lib/supabase/profile";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
          .select("display_name").eq("id", currentUser.id).single();
        if (profileError) throw profileError;
        if (!active) return;
        const metadataName =
          (typeof currentUser.user_metadata?.full_name === "string" && currentUser.user_metadata.full_name) ||
          (typeof currentUser.user_metadata?.name === "string" && currentUser.user_metadata.name) || "";
        setUser(currentUser);
        setName(data.display_name || metadataName);
      } catch {
        if (active) { setUser(currentUser); setError("Your personal details could not be loaded. Please refresh."); }
      } finally { if (active) setLoading(false); }
    }
    void loadProfile();
    return () => { active = false; };
  }, [router]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSaving(true); setMessage(""); setError("");
    const { data, error: saveError } = await getSupabaseBrowserClient().from("profiles")
      .update({ display_name: name.trim() || null }).eq("id", user.id)
      .select("display_name").single();
    setSaving(false);
    if (saveError || !data) { setError("Could not save your name. Please try again."); return; }
    setName(data.display_name || "");
    setMessage("Your personal information has been saved.");
    window.dispatchEvent(new CustomEvent("worldbrief-profile-updated", { detail: { displayName: data.display_name } }));
    setMessage("Saved successfully. Returning to WorldBrief…");
    window.setTimeout(() => router.replace("/"), 650);
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] text-[#171717]">Loading your profile…</main>;

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-4 py-8 text-[#171717] sm:py-12">
      <section className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm font-semibold text-[#a3292e] hover:text-[#842126]">← Back to WorldBrief</Link>
        <div className="mt-6 overflow-hidden rounded-3xl border border-stone-300 bg-white shadow-2xl">
          <header className="border-b border-stone-300 bg-[#eeece6] p-6 sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[.22em] text-[#a3292e]">YOUR ACCOUNT</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">My Profile</h1>
            <p className="mt-2 text-sm text-stone-600">Manage your personal account information.</p>
          </header>
          <form onSubmit={saveProfile} className="space-y-7 p-6 sm:p-9">
            <section>
              <h2 className="text-xs font-bold uppercase tracking-[.16em] text-stone-600">Account email</h2>
              <div className="mt-3 rounded-2xl border border-stone-300 bg-[#eeece6] p-4">
                <p className="break-all font-semibold">{user?.email || "No email available"}</p>
                <p className="mt-1 text-xs text-stone-500">Your sign-in email is managed by your authentication provider.</p>
              </div>
            </section>
            <label className="block text-sm font-semibold">Display name
              <input value={name} onChange={e => setName(e.target.value)} maxLength={80}
                className="mt-2 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-[#171717] outline-none focus:border-[#a3292e]"
                placeholder="Enter your display name" />
            </label>
            {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button disabled={saving} className="w-full rounded-xl bg-[#a3292e] px-5 py-3.5 font-bold text-white transition hover:bg-[#842126] disabled:opacity-60">
              {saving ? "Saving…" : "Save personal information"}
            </button>
            <p className="text-center text-xs text-stone-500">Your personal account details are private to your account.</p>
          </form>
        </div>
      </section>
    </main>
  );
}
