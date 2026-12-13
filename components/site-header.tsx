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
      if (!currentUser) {
        setProfileName("");
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", currentUser.id)
        .maybeSingle();
      if (active) setProfileName(data?.display_name || "");
    }

    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      void refreshProfile(error ? null : data.user);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      void refreshProfile(session?.user ?? null);
      setLoading(false);
    });

    const onProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ displayName?: string | null }>).detail;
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

  const displayName =
    profileName ||
    (typeof user?.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    (typeof user?.user_metadata?.name === "string" && user.user_metadata.name) ||
    user?.email ||
    "My Account";
  const initial = displayName.trim().charAt(0).toUpperCase() || "U";

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/95 text-white backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
        <Link href="/" className="text-xl font-black tracking-tight">
          WorldBrief<span className="text-red-500">.</span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
          <a href="#country">My Country</a>
          <a href="#global">Global</a>
          <a href="#sections">Sections</a>
          <a href="#about">About</a>
        </nav>

        {loading ? (
          <span className="rounded-full bg-slate-800 px-5 py-2.5 text-sm text-slate-400">
            Checking…
          </span>
        ) : user ? (
          <details className="group relative">
            <summary
              aria-label="Open account menu"
              className="flex cursor-pointer list-none items-center gap-2 rounded-full p-1.5 transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400 [&::-webkit-details-marker]:hidden"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-red-600 text-sm font-bold text-white">
                {initial}
              </span>
              <svg
                aria-hidden="true"
                className="h-4 w-4 text-slate-300 transition group-open:rotate-180"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M5.22 7.22a.75.75 0 0 1 1.06 0L10 10.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.28a.75.75 0 0 1 0-1.06Z"
                  clipRule="evenodd"
                />
              </svg>
            </summary>

            <div className="absolute right-0 z-30 mt-3 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 p-2 shadow-2xl">
              <div className="flex items-center gap-3 border-b border-slate-800 px-3 py-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-600 text-base font-bold">
                  {initial}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{displayName}</p>
                  <p className="truncate text-xs text-slate-400">{user.email}</p>
                  <p className="mt-1 text-[11px] font-medium text-emerald-400">Signed in</p>
                </div>
              </div>

              <div className="py-2">
                <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  Personal
                </p>
                <Link href="/profile" className="menu-link">
                  <span>My Profile</span>
                  <span className="menu-hint">Personal information</span>
                </Link>
                <Link href="/profile" className="menu-link">
                  <span>Preferences &amp; Interests</span>
                  <span className="menu-hint">Customize your news feed</span>
                </Link>
                <Link href="/profile" className="menu-link">
                  <span>Language &amp; Region</span>
                  <span className="menu-hint">Choose language and country</span>
                </Link>
                <span className="menu-link menu-disabled">
                  <span>Notifications</span>
                  <span className="menu-hint">Coming soon</span>
                </span>
              </div>

              <div className="border-t border-slate-800 py-2">
                <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  Your News
                </p>
                {["Saved Articles", "Reading History", "My Daily Briefing", "Followed Topics & Publishers"].map(
                  (item) => (
                    <span key={item} className="menu-link menu-disabled">
                      <span>{item}</span>
                      <span className="menu-hint">Coming soon</span>
                    </span>
                  )
                )}
              </div>

              <div className="border-t border-slate-800 py-2">
                <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  Account &amp; Support
                </p>
                {["Privacy & Security", "Settings", "Help & Feedback", "About WorldBrief"].map(
                  (item) => (
                    <span key={item} className="menu-link menu-disabled">
                      <span>{item}</span>
                      <span className="menu-hint">Coming soon</span>
                    </span>
                  )
                )}
              </div>

              <div className="border-t border-slate-800 p-1 pt-2">
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="flex w-full items-center rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-300 transition hover:bg-red-500/10 disabled:opacity-60"
                >
                  {signingOut ? "Signing out…" : "Sign Out"}
                </button>
              </div>
            </div>
          </details>
        ) : (
          <Link
            href="/login"
            className="rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500"
          >
            Sign in
          </Link>
        )}
      </div>

      <style jsx>{`
        .menu-link {
          display: flex;
          flex-direction: column;
          gap: 2px;
          border-radius: 10px;
          padding: 9px 12px;
          color: #e2e8f0;
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
        }
        a.menu-link:hover {
          background: #1e293b;
        }
        .menu-hint {
          color: #94a3b8;
          font-size: 11px;
          font-weight: 400;
        }
        .menu-disabled {
          cursor: default;
          opacity: 0.62;
        }
      `}</style>
    </header>
  );
}
