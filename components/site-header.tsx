"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { NAV_GROUPS } from "@/lib/site-sections";

const personalItems = [
  { symbol: "◎", title: "My Profile", description: "Personal information", href: "/profile", ready: true },
  { symbol: "✳", title: "Preferences & Interests", description: "Customize your news feed", href: "/preferences", ready: true },
  { symbol: "◉", title: "Language & Region", description: "Choose language and country", href: "/language-region", ready: true },
  { symbol: "♧", title: "Notifications", description: "Breaking news and daily updates", ready: false },
];

const newsItems = [
  { symbol: "▤", title: "Saved Articles", description: "Your bookmarked stories" },
  { symbol: "◷", title: "Reading History", description: "Stories you have explored" },
  { symbol: "✦", title: "Trending Now", description: "Breaking and recently published stories", href: "/trending" },
  { symbol: "▤", title: "Today’s Newspaper", description: "Daily edition and previous dates", href: "/newspaper" },
  { symbol: "◷", title: "My Daily Briefing", description: "A daily news overview for you" },
  { symbol: "⌖", title: "Followed Topics & Publishers", description: "Your favourite sources and topics" },
];

const accountItems = [
  { symbol: "⬡", title: "Privacy & Security", description: "Manage your account privacy" },
  { symbol: "⚙", title: "Settings", description: "Manage your preferences" },
  { symbol: "?", title: "Help & Feedback", description: "Get help or share feedback" },
  { symbol: "ⓘ", title: "About WorldBrief", description: "Learn about our platform" },
];

export default function SiteHeader() {
  const [user, setUser] = useState<User | null>(null);
  const [profileName, setProfileName] = useState("");
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let supabase: ReturnType<typeof getSupabaseBrowserClient>;
    try {
      supabase = getSupabaseBrowserClient();
    } catch {
      // Preview deployments may not have Supabase Preview environment variables.
      // Keep the public news edition usable instead of crashing the whole page.
      setLoading(false);
      return;
    }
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

  function renderMenuSection(title: string, items: typeof personalItems | typeof newsItems | typeof accountItems) {
    return (
      <section className="menu-section">
        <h3 className="section-title">{title}</h3>
        <div className="section-items">
          {items.map((item) => {
            const content = (
              <>
                <span className="item-icon" aria-hidden="true">{item.symbol}</span>
                <span className="item-copy">
                  <span className="item-title">{item.title}</span>
                  <span className="item-description">{item.description}</span>
                </span>
                {"ready" in item && item.ready ? (
                  <span className="item-arrow" aria-hidden="true">›</span>
                ) : (
                  <span className="soon-badge">Soon</span>
                )}
              </>
            );
            return "href" in item && item.href ? (
              <Link key={item.title} href={item.href} className="menu-item">{content}</Link>
            ) : (
              <div key={item.title} className="menu-item menu-item-muted" aria-disabled="true">{content}</div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <header className="sticky top-0 z-20 border-b border-[#292929] bg-[#171717]/95 text-white backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
        <Link href="/" className="text-xl font-black tracking-tight">
          WorldBrief<span className="text-[#a3292e]">.</span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-6 text-sm font-semibold text-[#eeece6] lg:flex">
          <Link href="/trending">Top Stories</Link>
          <Link href="/india">India</Link>
          <Link href="/world">World</Link>
          <Link href="/business">Business</Link>
          <Link href="/technology">Technology</Link>
          <Link href="/newspaper">Newspaper</Link>
          <Link href="/briefcast">BriefCast</Link>
          <Link href="/student-hub">Student Hub</Link>
          <Link href="/storylens">StoryLens</Link>
          <details className="relative">
            <summary className="cursor-pointer list-none rounded-full border border-white/25 px-4 py-3 text-sm font-semibold hover:bg-white/10">Explore all ↓</summary>
            <div className="absolute right-0 top-11 z-50 grid w-[min(90vw,720px)] grid-cols-2 gap-5 rounded-2xl border border-[#d8d4cc] bg-[#f7f5f0] p-5 text-[#171717] shadow-2xl">
              {NAV_GROUPS.map(group => <section key={group.title}><h2 className="mb-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#a3292e]">{group.title}</h2><div className="grid gap-1">{group.items.map(([label,href]) => <Link key={href} href={href} className="rounded-lg px-3 py-3 text-sm font-medium hover:bg-[#eeece6]">{label} ↗</Link>)}</div></section>)}
            </div>
          </details>
        </nav>

        {loading ? (
          <span className="rounded-full bg-[#292929] px-5 py-2.5 text-sm text-[#c8c3ba]">Checking…</span>
        ) : user ? (
          <details className="account-menu group">
            <summary aria-label="Open account menu" className="avatar-trigger">
              <span className="avatar-letter">{initial}</span>
              <svg aria-hidden="true" className="chevron group-open:rotate-180" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M5.22 7.22a.75.75 0 0 1 1.06 0L10 10.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
              </svg>
            </summary>

            <div className="dropdown-panel">
              <div className="profile-card">
                <div className="profile-avatar">{initial}</div>
                <div className="profile-identity">
                  <p className="profile-name">{displayName}</p>
                  <p className="profile-email">{user.email}</p>
                  <span className="signed-in"><span className="status-dot" /> Signed in</span>
                </div>
              </div>

              {renderMenuSection("Personal", personalItems)}
              {renderMenuSection("Your News", newsItems)}
              {renderMenuSection("Account & Support", accountItems)}

              <div className="signout-area">
                <button type="button" onClick={handleSignOut} disabled={signingOut} className="signout-button">
                  <span aria-hidden="true">↪</span>
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              </div>
            </div>
          </details>
        ) : (
          <Link href="/login" className="rounded-full bg-[#a3292e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#842126]">
            Sign in
          </Link>
        )}
      </div>
      <div className="mobile-navigation lg:hidden">
        <nav aria-label="Quick navigation" className="mobile-quick-links">
          <Link href="/trending">Top Stories</Link>
          <Link href="/india">India</Link>
          <Link href="/world">World</Link>
          <Link href="/business">Business</Link>
          <Link href="/technology">Technology</Link>
          <Link href="/newspaper">Newspaper</Link>
        </nav>
        <details className="mobile-explore">
          <summary aria-label="Open main menu"><span aria-hidden="true">☰</span> Menu <span aria-hidden="true">⌄</span></summary>
          <div className="mobile-menu-panel">
            {NAV_GROUPS.map(group => (
              <section key={group.title}>
                <h2>{group.title}</h2>
                <div className="mobile-menu-items">
                  {group.items.map(([label, href]) => (
                    <Link key={href} href={href}>{label}<span aria-hidden="true">↗</span></Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </details>
      </div>

      <style jsx global>{`
        .mobile-navigation {
          display: flex; align-items: center; gap: 12px; position: relative;
          border-top: 1px solid rgba(255,255,255,.10); padding: 10px 16px;
        }
        .mobile-quick-links {
          display: flex; align-items: center; gap: 10px; min-width: 0;
          overflow-x: auto; scrollbar-width: none; flex: 1;
        }
        .mobile-quick-links::-webkit-scrollbar { display: none; }
        .mobile-quick-links a {
          flex: 0 0 auto; padding: 9px 13px; border: 1px solid rgba(255,255,255,.16);
          border-radius: 999px; color: #eeece6; font-size: 13px; font-weight: 600;
          white-space: nowrap;
        }
        .mobile-quick-links a:hover { background: rgba(255,255,255,.10); }
        .mobile-explore { position: relative; flex: 0 0 auto; }
        .mobile-explore > summary {
          display: flex; align-items: center; gap: 7px; cursor: pointer;
          list-style: none; white-space: nowrap; border-radius: 999px;
          padding: 10px 14px; background: #a3292e; color: white;
          font-size: 14px; font-weight: 750;
        }
        .mobile-explore > summary::-webkit-details-marker { display: none; }
        .mobile-menu-panel {
          position: absolute; top: calc(100% + 10px); right: -4px; z-index: 60;
          display: grid; grid-template-columns: 1fr 1fr; gap: 18px;
          width: min(92vw, 520px); max-height: 72vh; overflow-y: auto;
          padding: 18px; border: 1px solid #d8d4cc; border-radius: 18px;
          background: #f7f5f0; color: #171717;
          box-shadow: 0 22px 60px rgba(0,0,0,.48);
        }
        .mobile-menu-panel h2 {
          margin: 0 0 9px; color: #a3292e; font-size: 11px;
          font-weight: 800; letter-spacing: .12em; text-transform: uppercase;
        }
        .mobile-menu-items { display: grid; gap: 5px; }
        .mobile-menu-items a {
          display: flex; align-items: center; justify-content: space-between;
          gap: 8px; padding: 11px 10px; border-radius: 10px;
          color: #171717; font-size: 14px; font-weight: 550;
        }
        .mobile-menu-items a:hover { background: #eeece6; }
        .mobile-menu-items a span { color: #a3292e; }
        @media (max-width: 380px) {
          .mobile-navigation { gap: 7px; padding-inline: 10px; }
          .mobile-quick-links { gap: 7px; }
          .mobile-quick-links a { padding: 8px 10px; font-size: 12px; }
          .mobile-explore > summary { padding: 9px 11px; font-size: 13px; }
          .mobile-menu-panel { grid-template-columns: 1fr; width: min(94vw, 360px); }
        }
        .account-menu { position: relative; }
        .avatar-trigger {
          display: flex; align-items: center; gap: 9px; padding: 4px;
          list-style: none; cursor: pointer; border-radius: 999px;
          transition: background .18s ease;
        }
        .avatar-trigger::-webkit-details-marker { display: none; }
        .avatar-trigger:hover { background: #1e293b; }
        .avatar-letter, .profile-avatar {
          display: grid; place-items: center; flex: 0 0 auto;
          border: 1px solid rgba(255,255,255,.16);
          border-radius: 50%; color: white; font-weight: 750;
          background: linear-gradient(145deg,#a3292e,#842126);
        }
        .avatar-letter { width: 38px; height: 38px; font-size: 14px; }
        .chevron { width: 16px; height: 16px; color: #77736d; transition: transform .18s ease; }
        .dropdown-panel {
          position: absolute; top: calc(100% + 13px); right: 0; z-index: 50;
          width: 356px; max-width: calc(100vw - 24px);
          max-height: min(76vh, 690px); overflow-y: auto;
          padding: 10px; border: 1px solid #d8d4cc; border-radius: 20px;
          background: #f7f5f0; color: #171717;
          box-shadow: 0 22px 60px rgba(0,0,0,.48);
          animation: menu-in .16s ease-out;
        }
        @keyframes menu-in { from { opacity: 0; transform: translateY(-5px); } to { opacity: 1; transform: translateY(0); } }
        .profile-card {
          display: flex; align-items: center; gap: 12px;
          padding: 13px 12px 16px; margin-bottom: 5px;
          border-bottom: 1px solid #d8d4cc;
          background: linear-gradient(110deg,rgba(163,41,46,.10),transparent 70%);
          border-radius: 13px 13px 0 0;
        }
        .profile-avatar { width: 46px; height: 46px; font-size: 17px; }
        .profile-identity { min-width: 0; }
        .profile-name { margin: 0; overflow: hidden; color: #171717; font-size: 14px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
        .profile-email { margin: 3px 0 6px; overflow: hidden; color: #77736d; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
        .signed-in { display: inline-flex; align-items: center; gap: 6px; color: #52785a; font-size: 10px; font-weight: 600; }
        .status-dot { width: 6px; height: 6px; border-radius: 50%; background: #52785a; }
        .menu-section { padding: 10px 0; border-bottom: 1px solid #d8d4cc; }
        .section-title { margin: 0 8px 7px; color: #77736d; font-size: 9px; font-weight: 800; letter-spacing: .17em; text-transform: uppercase; }
        .section-items { display: grid; gap: 3px; }
        .menu-item {
          display: flex; align-items: center; gap: 11px; min-height: 54px;
          padding: 7px 9px; border-radius: 12px; color: #171717;
          text-decoration: none; transition: background .16s ease, border-color .16s ease;
          border: 1px solid transparent;
        }
        a.menu-item:hover { background: #eeece6; border-color: #d8d4cc; }
        .item-icon {
          display: grid; place-items: center; width: 34px; height: 34px;
          flex: 0 0 auto; border: 1px solid #d8d4cc; border-radius: 10px;
          background: #eeece6; color: #a3292e; font-size: 17px;
        }
        .item-copy { display: grid; gap: 3px; min-width: 0; flex: 1; }
        .item-title { color: #171717; font-size: 12px; font-weight: 650; line-height: 1.25; }
        .item-description { color: #77736d; font-size: 10px; line-height: 1.3; }
        .item-arrow { color: #77736d; font-size: 22px; line-height: 1; }
        .soon-badge {
          flex: 0 0 auto; padding: 4px 7px; border: 1px solid #d8d4cc;
          border-radius: 999px; background: #eeece6; color: #77736d;
          font-size: 9px; font-weight: 700; letter-spacing: .02em;
        }
        .menu-item-muted { opacity: .72; cursor: default; }
        .signout-area { padding: 10px 2px 2px; }
        .signout-button {
          display: flex; align-items: center; gap: 10px; width: 100%;
          padding: 11px 12px; border: 1px solid rgba(163,41,46,.22);
          border-radius: 12px; background: rgba(163,41,46,.08);
          color: #a3292e; font-size: 12px; font-weight: 700; text-align: left;
          transition: background .16s ease;
        }
        .signout-button:hover { background: rgba(163,41,46,.14); }
        .signout-button:disabled { opacity: .6; }
        @media (max-width: 480px) {
          .dropdown-panel { right: -4px; width: 340px; max-height: 78vh; }
        }
      `}</style>
    </header>
  );
}
