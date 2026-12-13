"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function SiteHeader() {
  const [user, setUser] = useState<User | null>(null);
  const [profileName, setProfileName] = useState("");
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let active = true;
    async function refreshProfile(currentUser: User | null) {
      setUser(currentUser);
      if (!currentUser) { setProfileName(""); return; }
      const { data } = await supabase.from("profiles").select("display_name").eq("id", currentUser.id).maybeSingle();
      if (active) setProfileName(data?.display_name || "");
    }
    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      void refreshProfile(error ? null : data.user);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      void refreshProfile(session?.user ?? null);
      setLoading(false);
    });
    const onProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{displayName?: string | null}>).detail;
      setProfileName(detail?.displayName || "");
    };
    window.addEventListener("worldbrief-profile-updated", onProfileUpdated);
    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener("worldbrief-profile-updated", onProfileUpdated);
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    const { error } = await getSupabaseBrowserClient().auth.signOut();
    setSigningOut(false);
    if (!error) window.location.assign("/");
  }

  const displayName = profileName ||
    (typeof user?.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    (typeof user?.user_metadata?.name === "string" && user.user_metadata.name) ||
    user?.email || "My Account";

  return (
    <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/95 text-white backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
        <Link href="/" className="text-xl font-black tracking-tight">WorldBrief<span className="text-red-500">.</span></Link>
        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
          <a href="#country">My Country</a><a href="#global">Global</a><a href="#sections">Sections</a><a href="#about">About</a>
        </nav>
        {loading ? (
          <span className="rounded-full bg-slate-800 px-5 py-2.5 text-sm text-slate-400">Checking…</span>
        ) : user ? (
          <div className="flex items-center gap-3">
            <Link href="/profile" className="max-w-40 truncate text-sm font-semibold text-red-300 hover:underline" title="View your profile">{displayName}</Link>
            <button type="button" onClick={handleSignOut} disabled={signingOut} className="rounded-full border border-slate-600 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-60">
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        ) : (
          <Link href="/login" className="rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500">Sign in</Link>
        )}
      </div>
    </header>
  );
}
