"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { NAV_GROUPS } from "@/lib/site-sections";
import { uiText } from "@/lib/ui-translations";

const personalItems = [
  { symbol: "◎", title: "My Profile", description: "Personal information", href: "/profile", ready: true },
  { symbol: "✳", title: "Preferences & Interests", description: "Customize your news feed", href: "/preferences", ready: true },
  { symbol: "◉", title: "Language & Region", description: "Choose language and country", href: "/language-region", ready: true },
  { symbol: "♧", title: "Notifications", description: "Breaking news and daily updates", href: "/account/notifications", ready: true },
];

const newsItems = [
  { symbol: "▤", title: "Saved Articles", description: "Your bookmarked stories", href: "/account/saved", ready: true },
  { symbol: "◷", title: "Reading History", description: "Stories you have explored", href: "/account/history", ready: true },
  { symbol: "✦", title: "Trending Now", description: "Breaking and recently published stories", href: "/trending", ready: true },
  { symbol: "▤", title: "Today’s Newspaper", description: "Daily edition and previous dates", href: "/newspaper", ready: true },
  { symbol: "◷", title: "My Daily Briefing", description: "A daily news overview for you", href: "/account/daily-briefing", ready: true },
  { symbol: "⌖", title: "Followed Topics & Publishers", description: "Your favourite sources and topics", href: "/account/following", ready: true },
];

const featureItems = [
  ["BriefCast", "/briefcast"],
  ["Quiz", "/daily-quiz"],
  ["StoryLens", "/storylens"],
  ["Evidence Desk", "/evidence-desk"],
  ["Multiple Perspectives", "/multiple-perspectives"],
  ["Timeline & Corrections", "/timeline"],
  ["Campus Brief", "/campus-brief"],
  ["Student Hub", "/student-hub"],
  ["ExamPrep", "/examprep"],
  ["Fact Check", "/fact-check"],
  ["Newspaper Edition", "/newspaper-edition"],
] as const;

const publicNewsItems = [
  ["Top Stories", "/trending"],
  ["Live Updates", "/live"],
  ["India", "/india"],
  ["World", "/world"],
  ["City & Local News", "/city-news"],
  ["Business & Economy", "/business"],
  ["Technology & AI", "/technology"],
  ["Science & Research", "/science"],
  ["Sports", "/sports"],
  ["Education", "/education"],
  ["Entertainment", "/entertainment"],
  ["Search", "/search"],
  ["Newspaper Edition", "/newspaper-edition"],
  ["Daily News Archive", "/newspaper"],
 ] as const;

const signedInNavigationItems = [
  ...publicNewsItems,
  ...featureItems.filter(([, href]) => !publicNewsItems.some(([, publicHref]) => publicHref === href)),
];

// Public preview is intentionally limited to the core open newsroom.
const publicPaths = new Set<string>([
  "/trending",
  "/live",
  "/india",
  "/newspaper-edition",
  "/newspaper",
  "/about",
]);

// Every other destination in the actual site menu requires an account.
const protectedPaths = new Set<string>([
  ...NAV_GROUPS.flatMap(group => group.items.map(([, href]) => href)).filter(href => !publicPaths.has(href)),
  "/for-you",
  "/my-region",
  "/saved",
  "/history",
  "/notifications",
  "/preferences",
  "/language-region",
  "/profile",
]);

const accountItems = [
  { symbol: "⬡", title: "Privacy & Security", description: "Manage your account privacy", href: "/account/privacy", ready: true },
  { symbol: "⚙", title: "Settings", description: "Manage your preferences", href: "/account/settings", ready: true },
  { symbol: "?", title: "Help & Feedback", description: "Get help or share feedback", href: "/account/help", ready: true },
  { symbol: "ⓘ", title: "About WorldBrief", description: "Learn about our platform", href: "/account/about", ready: true },
];

export default function SiteHeader() {
  const [user, setUser] = useState<User | null>(null);
  const [profileName, setProfileName] = useState("");
  const [countryCode, setCountryCode] = useState("IN");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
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
        setPreferredLanguage("en");
        setCountryCode("IN");
        setPreferredLanguage("en");
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("display_name, country_code, preferred_language")
        .eq("id", currentUser.id)
        .maybeSingle();
      if (active) {
        setProfileName(data?.display_name || "");
        setCountryCode(typeof data?.country_code === "string" && /^[A-Za-z]{2}$/.test(data.country_code) ? data.country_code.toUpperCase() : "IN");
        setPreferredLanguage(typeof data?.preferred_language === "string" ? data.preferred_language : "en");
      }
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

  function handleNavigation(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (!user && protectedPaths.has(href)) {
      event.preventDefault();
      window.location.assign(`/login?next=${encodeURIComponent(href)}`);
    }
  }

  const displayName =
    profileName ||
    (typeof user?.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    (typeof user?.user_metadata?.name === "string" && user.user_metadata.name) ||
    user?.email ||
    "My Account";
  const initial = displayName.trim().charAt(0).toUpperCase() || "U";
  const selectedCountryName = new Intl.DisplayNames([preferredLanguage || "en"], { type: "region" }).of(countryCode) || "My Country";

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
                  <span className="item-title">{uiText(preferredLanguage, item.title)}</span>
                  <span className="item-description">{uiText(preferredLanguage, item.description)}</span>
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
        <Link href="/" aria-label="WorldBrief home" className="shrink-0 text-[25px] font-black leading-none tracking-[-0.055em] sm:text-[29px] lg:text-[30px]">
          <span className="text-[#f7f5f0]">World</span><span className="text-[#c45a5e]">Brief</span><span className="text-[#d8d4cc]">.</span>
        </Link>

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
                  <span className="signed-in"><span className="status-dot" /> {uiText(preferredLanguage, "Signed in")}</span>
                </div>
              </div>

              {renderMenuSection(uiText(preferredLanguage, "Personal"), personalItems)}
              {renderMenuSection(uiText(preferredLanguage, "Your News"), newsItems)}
              {renderMenuSection(uiText(preferredLanguage, "Account & Support"), accountItems)}

              <div className="signout-area">
                <button type="button" onClick={handleSignOut} disabled={signingOut} className="signout-button">
                  <span aria-hidden="true">↪</span>
                  {signingOut ? "…" : uiText(preferredLanguage, "Sign out")}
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
      {!loading ? (
        <nav aria-label="WorldBrief navigation" className="feature-navigation hidden lg:flex">
          {(user ? signedInNavigationItems : publicNewsItems).map(([label, href]) => <Link key={href} href={href} onClick={(event) => handleNavigation(event, href)}>{href === "/india" ? selectedCountryName : uiText(preferredLanguage, label)}<span aria-hidden="true">↗</span></Link>)}
        </nav>
      ) : null}
      <div className="mobile-navigation lg:hidden">
        {!loading ? (
          user ? (
            <nav aria-label="WorldBrief navigation" className="mobile-quick-links">
              {signedInNavigationItems.map(([label, href]) => <Link key={href} href={href} onClick={(event) => handleNavigation(event, href)}>{href === "/india" ? selectedCountryName : uiText(preferredLanguage, label)}</Link>)}
            </nav>
          ) : (
            <nav aria-label="News and editions" className="mobile-quick-links">
              {publicNewsItems.map(([label, href]) => <Link key={href} href={href}>{href === "/india" ? selectedCountryName : uiText(preferredLanguage, label)}</Link>)}
            </nav>
          )
        ) : null}
        <details className="mobile-explore">
          <summary aria-label="Open WorldBrief main menu"><span className="menu-bars" aria-hidden="true">☰</span><span>{uiText(preferredLanguage, "Menu")}</span><span aria-hidden="true">⌄</span></summary>
          <div className="mobile-menu-panel">
            <div className="mobile-menu-heading"><div><p>WORLDBRIEF</p><h2>{uiText(preferredLanguage, "Everything in one place")}</h2></div><span>☰</span></div>
            {NAV_GROUPS.map(group => (
              <details className="mobile-menu-group" key={group.title}>
                <summary><span>{uiText(preferredLanguage, group.title)}</span><span className="group-count">{group.items.length} {preferredLanguage === "hi" ? "विभाग" : preferredLanguage === "es" ? "secciones" : "sections"} <b>＋</b></span></summary>
                <div className="mobile-menu-items">
                  {group.items.map(([label, href]) => (
                    <Link key={href} href={href} onClick={(event) => handleNavigation(event, href)}>{href === "/india" ? selectedCountryName : uiText(preferredLanguage, label)}<span aria-hidden="true">↗</span></Link>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </details>
      </div>

      <style jsx global>{`
        .mobile-navigation {
          display:flex; flex-direction:column; align-items:stretch; gap:10px; position:relative;
          border-top:1px solid rgba(255,255,255,.10); padding:11px 16px;
        }
        .mobile-quick-links { width:100%; margin:0; }
        .feature-navigation {
          align-items:center; gap:8px; overflow-x:auto; scrollbar-width:none;
          border-top:1px solid rgba(255,255,255,.10); padding:10px max(20px,calc((100vw - 1280px)/2));
        }
        .feature-navigation::-webkit-scrollbar { display:none; }
        .feature-navigation a {
          flex:0 0 auto; display:inline-flex; align-items:center; gap:7px;
          padding:9px 13px; border:1px solid rgba(255,255,255,.16); border-radius:999px;
          color:#eeece6; font-size:12px; font-weight:700; white-space:nowrap;
          background:rgba(255,255,255,.035);
        }
        .feature-navigation a span { color:#d98b8e; }
        .feature-navigation a:hover { border-color:#c45a5e; background:rgba(163,41,46,.18); }

        .mobile-quick-links {
          display:flex; align-items:center; gap:9px; width:100%; min-width:0;
          overflow-x:auto; scrollbar-width:none; flex:0 0 auto;
        }
        .mobile-quick-links::-webkit-scrollbar { display:none; }
        .mobile-quick-links a {
          flex:0 0 auto; padding:10px 14px; border:1px solid rgba(255,255,255,.17);
          border-radius:999px; color:#eeece6; font-size:12px; font-weight:700; white-space:nowrap;
        }
        .mobile-quick-links a:hover { background:rgba(255,255,255,.10); }
        .mobile-explore { position:relative; flex:0 0 auto; align-self:flex-end; }
        .mobile-explore > summary {
          display:flex; align-items:center; gap:8px; cursor:pointer; list-style:none;
          white-space:nowrap; border-radius:13px; padding:12px 16px;
          background:#a3292e; color:white; font-size:15px; font-weight:800;
          box-shadow:0 4px 14px rgba(163,41,46,.28);
        }
        .mobile-explore > summary::-webkit-details-marker { display:none; }
        .menu-bars { font-size:17px; line-height:1; }
        .mobile-menu-panel {
          position:absolute; top:calc(100% + 8px); right:0; z-index:70;
          width:min(94vw,460px); max-height:calc(100dvh - 220px); overflow-y:auto;
          padding:16px; border:1px solid #d8d4cc; border-radius:20px;
          background:#f7f5f0; color:#171717; box-shadow:0 24px 70px rgba(0,0,0,.48);
          overscroll-behavior:contain;
        }
        .mobile-menu-heading {
          display:flex; align-items:center; justify-content:space-between; gap:12px;
          padding:7px 6px 16px; margin-bottom:8px; border-bottom:1px solid #d8d4cc;
        }
        .mobile-menu-heading p { margin:0 0 5px; color:#a3292e; font-size:10px; font-weight:850; letter-spacing:.15em; }
        .mobile-menu-heading h2 { margin:0; color:#171717; font-size:20px; font-weight:850; letter-spacing:-.03em; }
        .mobile-menu-heading > span { display:grid; place-items:center; width:42px; height:42px; border-radius:13px; background:#eeece6; color:#a3292e; font-size:21px; }
        .mobile-menu-group { border-bottom:1px solid #e2ded6; }
        .mobile-menu-group > summary {
          display:flex; align-items:center; justify-content:space-between; gap:10px;
          min-height:58px; padding:12px 8px; cursor:pointer; list-style:none;
          color:#171717; font-size:15px; font-weight:800;
        }
        .mobile-menu-group > summary::-webkit-details-marker { display:none; }
        .group-count { display:flex; align-items:center; gap:9px; color:#77736d; font-size:11px; font-weight:600; }
        .group-count b { color:#a3292e; font-size:19px; }
        .mobile-menu-group[open] .group-count b { transform:rotate(45deg); }
        .mobile-menu-items { display:grid; grid-template-columns:1fr 1fr; gap:5px; padding:0 2px 13px; }
        .mobile-menu-items a {
          display:flex; align-items:center; justify-content:space-between; gap:7px;
          min-height:46px; padding:10px 11px; border:1px solid #e5e1d9;
          border-radius:11px; background:#fffdfa; color:#171717;
          font-size:13px; font-weight:650; line-height:1.3;
        }
        .mobile-menu-items a:hover { background:#eeece6; border-color:#d8d4cc; }
        .mobile-menu-items a span { flex:0 0 auto; color:#a3292e; }
        .desktop-menu-panel { max-height:min(78vh,760px); overflow-y:auto; }
        .account-menu { position:relative; }
        .avatar-trigger {
          display:flex; align-items:center; gap:9px; padding:4px; list-style:none;
          cursor:pointer; border-radius:999px; transition:background .18s ease;
        }
        .avatar-trigger::-webkit-details-marker { display:none; }
        .avatar-trigger:hover { background:#1e293b; }
        .avatar-letter, .profile-avatar {
          display:grid; place-items:center; flex:0 0 auto; border:1px solid rgba(255,255,255,.16);
          border-radius:50%; color:white; font-weight:750; background:linear-gradient(145deg,#a3292e,#842126);
        }
        .avatar-letter { width:38px; height:38px; font-size:14px; }
        .chevron { width:16px; height:16px; color:#77736d; transition:transform .18s ease; }
        .dropdown-panel {
          position:absolute; top:calc(100% + 13px); right:0; z-index:50;
          width:356px; max-width:calc(100vw - 24px); max-height:min(76vh,690px);
          overflow-y:auto; padding:10px; border:1px solid #d8d4cc; border-radius:20px;
          background:#f7f5f0; color:#171717; box-shadow:0 22px 60px rgba(0,0,0,.48);
          animation:menu-in .16s ease-out;
        }
        @keyframes menu-in { from { opacity:0; transform:translateY(-5px); } to { opacity:1; transform:translateY(0); } }
        .profile-card {
          display:flex; align-items:center; gap:12px; padding:13px 12px 16px;
          margin-bottom:5px; border-bottom:1px solid #d8d4cc;
          background:linear-gradient(110deg,rgba(163,41,46,.10),transparent 70%); border-radius:13px 13px 0 0;
        }
        .profile-avatar { width:46px; height:46px; font-size:17px; }
        .profile-identity { min-width:0; }
        .profile-name { margin:0; overflow:hidden; color:#171717; font-size:14px; font-weight:700; text-overflow:ellipsis; white-space:nowrap; }
        .profile-email { margin:3px 0 6px; overflow:hidden; color:#77736d; font-size:11px; text-overflow:ellipsis; white-space:nowrap; }
        .signed-in { display:inline-flex; align-items:center; gap:6px; color:#52785a; font-size:10px; font-weight:600; }
        .status-dot { width:6px; height:6px; border-radius:50%; background:#52785a; }
        .menu-section { padding:10px 0; border-bottom:1px solid #d8d4cc; }
        .section-title { margin:0 8px 7px; color:#77736d; font-size:9px; font-weight:800; letter-spacing:.17em; text-transform:uppercase; }
        .section-items { display:grid; gap:3px; }
        .menu-item {
          display:flex; align-items:center; gap:11px; min-height:54px; padding:7px 9px;
          border:1px solid transparent; border-radius:12px; color:#171717; text-decoration:none;
          transition:background .16s ease,border-color .16s ease;
        }
        a.menu-item:hover { background:#eeece6; border-color:#d8d4cc; }
        .item-icon {
          display:grid; place-items:center; width:34px; height:34px; flex:0 0 auto;
          border:1px solid #d8d4cc; border-radius:10px; background:#eeece6; color:#a3292e; font-size:17px;
        }
        .item-copy { display:grid; gap:3px; min-width:0; flex:1; }
        .item-title { color:#171717; font-size:12px; font-weight:650; line-height:1.25; }
        .item-description { color:#77736d; font-size:10px; line-height:1.3; }
        .item-arrow { color:#77736d; font-size:22px; line-height:1; }
        .soon-badge { flex:0 0 auto; padding:4px 7px; border:1px solid #d8d4cc; border-radius:999px; background:#eeece6; color:#77736d; font-size:9px; font-weight:700; }
        .menu-item-muted { opacity:.72; cursor:default; }
        .signout-area { padding:10px 2px 2px; }
        .signout-button {
          display:flex; align-items:center; gap:10px; width:100%; padding:11px 12px;
          border:1px solid rgba(163,41,46,.22); border-radius:12px; background:rgba(163,41,46,.08);
          color:#a3292e; font-size:12px; font-weight:700; text-align:left;
        }
        .signout-button:hover { background:rgba(163,41,46,.14); }
        .signout-button:disabled { opacity:.6; }
        @media (max-width:480px) {
          .mobile-menu-panel { right:-8px; width:calc(100vw - 16px); max-height:calc(100dvh - 220px); padding:13px; }
          .mobile-menu-items a { font-size:13px; }
          .dropdown-panel { right:-4px; width:340px; max-height:78vh; }
        }
        @media (max-width:360px) {
          .mobile-navigation { gap:8px; padding-inline:8px; }
          .mobile-quick-links { gap:6px; }
          .mobile-quick-links a { padding:9px 10px; font-size:12px; }
          .mobile-explore > summary { gap:6px; padding:11px 12px; font-size:14px; }
          .mobile-menu-items { grid-template-columns:1fr; }
        }
      `}</style>
    </header>
  );
}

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
                  <span className="signed-in"><span className="status-dot" /> {uiText(preferredLanguage, "Signed in")}</span>
                </div>
              </div>

              {renderMenuSection(uiText(preferredLanguage, "Personal"), personalItems)}
              {renderMenuSection(uiText(preferredLanguage, "Your News"), newsItems)}
              {renderMenuSection(uiText(preferredLanguage, "Account & Support"), accountItems)}

              <div className="signout-area">
                <button type="button" onClick={handleSignOut} disabled={signingOut} className="signout-button">
                  <span aria-hidden="true">↪</span>
                  {signingOut ? "…" : uiText(preferredLanguage, "Sign out")}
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
      {user && !loading ? (
        <>
          <nav aria-label="News and editions" className="feature-navigation hidden lg:flex">
            {publicNewsItems.map(([label, href]) => <Link key={href} href={href} onClick={(event) => handleNavigation(event, href)}>{href === "/india" ? selectedCountryName : uiText(preferredLanguage, label)}<span aria-hidden="true">↗</span></Link>)}
          </nav>
          <nav aria-label="WorldBrief features" className="feature-navigation hidden lg:flex">
            {featureItems.map(([label, href]) => <Link key={href} href={href}>{uiText(preferredLanguage, label)}<span aria-hidden="true">↗</span></Link>)}
          </nav>
        </>
      ) : null}
      <div className="mobile-navigation lg:hidden">
        {!loading ? (
          user ? (
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <nav aria-label="News and editions" className="mobile-quick-links">
                {publicNewsItems.map(([label, href]) => <Link key={href} href={href} onClick={(event) => handleNavigation(event, href)}>{href === "/india" ? selectedCountryName : uiText(preferredLanguage, label)}</Link>)}
              </nav>
              <nav aria-label="WorldBrief features" className="mobile-quick-links">
                {featureItems.map(([label, href]) => <Link key={href} href={href}>{uiText(preferredLanguage, label)}</Link>)}
              </nav>
            </div>
          ) : (
            <nav aria-label="News and editions" className="mobile-quick-links">
              {publicNewsItems.map(([label, href]) => <Link key={href} href={href}>{href === "/india" ? selectedCountryName : uiText(preferredLanguage, label)}</Link>)}
            </nav>
          )
        ) : null}
        <details className="mobile-explore">
          <summary aria-label="Open WorldBrief main menu"><span className="menu-bars" aria-hidden="true">☰</span><span>{uiText(preferredLanguage, "Menu")}</span><span aria-hidden="true">⌄</span></summary>
          <div className="mobile-menu-panel">
            <div className="mobile-menu-heading"><div><p>WORLDBRIEF</p><h2>{uiText(preferredLanguage, "Everything in one place")}</h2></div><span>☰</span></div>
            {NAV_GROUPS.map(group => (
              <details className="mobile-menu-group" key={group.title}>
                <summary><span>{uiText(preferredLanguage, group.title)}</span><span className="group-count">{group.items.length} {preferredLanguage === "hi" ? "विभाग" : preferredLanguage === "es" ? "secciones" : "sections"} <b>＋</b></span></summary>
                <div className="mobile-menu-items">
                  {group.items.map(([label, href]) => (
                    <Link key={href} href={href} onClick={(event) => handleNavigation(event, href)}>{href === "/india" ? selectedCountryName : uiText(preferredLanguage, label)}<span aria-hidden="true">↗</span></Link>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </details>
      </div>

      <style jsx global>{`
        .mobile-navigation {
          display:flex; flex-direction:column; align-items:stretch; gap:10px; position:relative;
          border-top:1px solid rgba(255,255,255,.10); padding:11px 16px;
        }
        .mobile-quick-links { width:100%; margin:0; }
        .feature-navigation {
          align-items:center; gap:8px; overflow-x:auto; scrollbar-width:none;
          border-top:1px solid rgba(255,255,255,.10); padding:10px max(20px,calc((100vw - 1280px)/2));
        }
        .feature-navigation::-webkit-scrollbar { display:none; }
        .feature-navigation a {
          flex:0 0 auto; display:inline-flex; align-items:center; gap:7px;
          padding:9px 13px; border:1px solid rgba(255,255,255,.16); border-radius:999px;
          color:#eeece6; font-size:12px; font-weight:700; white-space:nowrap;
          background:rgba(255,255,255,.035);
        }
        .feature-navigation a span { color:#d98b8e; }
        .feature-navigation a:hover { border-color:#c45a5e; background:rgba(163,41,46,.18); }

        .mobile-quick-links {
          display:flex; align-items:center; gap:9px; width:100%; min-width:0;
          overflow-x:auto; scrollbar-width:none; flex:0 0 auto;
        }
        .mobile-quick-links::-webkit-scrollbar { display:none; }
        .mobile-quick-links a {
          flex:0 0 auto; padding:10px 14px; border:1px solid rgba(255,255,255,.17);
          border-radius:999px; color:#eeece6; font-size:12px; font-weight:700; white-space:nowrap;
        }
        .mobile-quick-links a:hover { background:rgba(255,255,255,.10); }
        .mobile-explore { position:relative; flex:0 0 auto; align-self:flex-end; }
        .mobile-explore > summary {
          display:flex; align-items:center; gap:8px; cursor:pointer; list-style:none;
          white-space:nowrap; border-radius:13px; padding:12px 16px;
          background:#a3292e; color:white; font-size:15px; font-weight:800;
          box-shadow:0 4px 14px rgba(163,41,46,.28);
        }
        .mobile-explore > summary::-webkit-details-marker { display:none; }
        .menu-bars { font-size:17px; line-height:1; }
        .mobile-menu-panel {
          position:absolute; top:calc(100% + 8px); right:0; z-index:70;
          width:min(94vw,460px); max-height:calc(100dvh - 220px); overflow-y:auto;
          padding:16px; border:1px solid #d8d4cc; border-radius:20px;
          background:#f7f5f0; color:#171717; box-shadow:0 24px 70px rgba(0,0,0,.48);
          overscroll-behavior:contain;
        }
        .mobile-menu-heading {
          display:flex; align-items:center; justify-content:space-between; gap:12px;
          padding:7px 6px 16px; margin-bottom:8px; border-bottom:1px solid #d8d4cc;
        }
        .mobile-menu-heading p { margin:0 0 5px; color:#a3292e; font-size:10px; font-weight:850; letter-spacing:.15em; }
        .mobile-menu-heading h2 { margin:0; color:#171717; font-size:20px; font-weight:850; letter-spacing:-.03em; }
        .mobile-menu-heading > span { display:grid; place-items:center; width:42px; height:42px; border-radius:13px; background:#eeece6; color:#a3292e; font-size:21px; }
        .mobile-menu-group { border-bottom:1px solid #e2ded6; }
        .mobile-menu-group > summary {
          display:flex; align-items:center; justify-content:space-between; gap:10px;
          min-height:58px; padding:12px 8px; cursor:pointer; list-style:none;
          color:#171717; font-size:15px; font-weight:800;
        }
        .mobile-menu-group > summary::-webkit-details-marker { display:none; }
        .group-count { display:flex; align-items:center; gap:9px; color:#77736d; font-size:11px; font-weight:600; }
        .group-count b { color:#a3292e; font-size:19px; }
        .mobile-menu-group[open] .group-count b { transform:rotate(45deg); }
        .mobile-menu-items { display:grid; grid-template-columns:1fr 1fr; gap:5px; padding:0 2px 13px; }
        .mobile-menu-items a {
          display:flex; align-items:center; justify-content:space-between; gap:7px;
          min-height:46px; padding:10px 11px; border:1px solid #e5e1d9;
          border-radius:11px; background:#fffdfa; color:#171717;
          font-size:13px; font-weight:650; line-height:1.3;
        }
        .mobile-menu-items a:hover { background:#eeece6; border-color:#d8d4cc; }
        .mobile-menu-items a span { flex:0 0 auto; color:#a3292e; }
        .desktop-menu-panel { max-height:min(78vh,760px); overflow-y:auto; }
        .account-menu { position:relative; }
        .avatar-trigger {
          display:flex; align-items:center; gap:9px; padding:4px; list-style:none;
          cursor:pointer; border-radius:999px; transition:background .18s ease;
        }
        .avatar-trigger::-webkit-details-marker { display:none; }
        .avatar-trigger:hover { background:#1e293b; }
        .avatar-letter, .profile-avatar {
          display:grid; place-items:center; flex:0 0 auto; border:1px solid rgba(255,255,255,.16);
          border-radius:50%; color:white; font-weight:750; background:linear-gradient(145deg,#a3292e,#842126);
        }
        .avatar-letter { width:38px; height:38px; font-size:14px; }
        .chevron { width:16px; height:16px; color:#77736d; transition:transform .18s ease; }
        .dropdown-panel {
          position:absolute; top:calc(100% + 13px); right:0; z-index:50;
          width:356px; max-width:calc(100vw - 24px); max-height:min(76vh,690px);
          overflow-y:auto; padding:10px; border:1px solid #d8d4cc; border-radius:20px;
          background:#f7f5f0; color:#171717; box-shadow:0 22px 60px rgba(0,0,0,.48);
          animation:menu-in .16s ease-out;
        }
        @keyframes menu-in { from { opacity:0; transform:translateY(-5px); } to { opacity:1; transform:translateY(0); } }
        .profile-card {
          display:flex; align-items:center; gap:12px; padding:13px 12px 16px;
          margin-bottom:5px; border-bottom:1px solid #d8d4cc;
          background:linear-gradient(110deg,rgba(163,41,46,.10),transparent 70%); border-radius:13px 13px 0 0;
        }
        .profile-avatar { width:46px; height:46px; font-size:17px; }
        .profile-identity { min-width:0; }
        .profile-name { margin:0; overflow:hidden; color:#171717; font-size:14px; font-weight:700; text-overflow:ellipsis; white-space:nowrap; }
        .profile-email { margin:3px 0 6px; overflow:hidden; color:#77736d; font-size:11px; text-overflow:ellipsis; white-space:nowrap; }
        .signed-in { display:inline-flex; align-items:center; gap:6px; color:#52785a; font-size:10px; font-weight:600; }
        .status-dot { width:6px; height:6px; border-radius:50%; background:#52785a; }
        .menu-section { padding:10px 0; border-bottom:1px solid #d8d4cc; }
        .section-title { margin:0 8px 7px; color:#77736d; font-size:9px; font-weight:800; letter-spacing:.17em; text-transform:uppercase; }
        .section-items { display:grid; gap:3px; }
        .menu-item {
          display:flex; align-items:center; gap:11px; min-height:54px; padding:7px 9px;
          border:1px solid transparent; border-radius:12px; color:#171717; text-decoration:none;
          transition:background .16s ease,border-color .16s ease;
        }
        a.menu-item:hover { background:#eeece6; border-color:#d8d4cc; }
        .item-icon {
          display:grid; place-items:center; width:34px; height:34px; flex:0 0 auto;
          border:1px solid #d8d4cc; border-radius:10px; background:#eeece6; color:#a3292e; font-size:17px;
        }
        .item-copy { display:grid; gap:3px; min-width:0; flex:1; }
        .item-title { color:#171717; font-size:12px; font-weight:650; line-height:1.25; }
        .item-description { color:#77736d; font-size:10px; line-height:1.3; }
        .item-arrow { color:#77736d; font-size:22px; line-height:1; }
        .soon-badge { flex:0 0 auto; padding:4px 7px; border:1px solid #d8d4cc; border-radius:999px; background:#eeece6; color:#77736d; font-size:9px; font-weight:700; }
        .menu-item-muted { opacity:.72; cursor:default; }
        .signout-area { padding:10px 2px 2px; }
        .signout-button {
          display:flex; align-items:center; gap:10px; width:100%; padding:11px 12px;
          border:1px solid rgba(163,41,46,.22); border-radius:12px; background:rgba(163,41,46,.08);
          color:#a3292e; font-size:12px; font-weight:700; text-align:left;
        }
        .signout-button:hover { background:rgba(163,41,46,.14); }
        .signout-button:disabled { opacity:.6; }
        @media (max-width:480px) {
          .mobile-menu-panel { right:-8px; width:calc(100vw - 16px); max-height:calc(100dvh - 220px); padding:13px; }
          .mobile-menu-items a { font-size:13px; }
          .dropdown-panel { right:-4px; width:340px; max-height:78vh; }
        }
        @media (max-width:360px) {
          .mobile-navigation { gap:8px; padding-inline:8px; }
          .mobile-quick-links { gap:6px; }
          .mobile-quick-links a { padding:9px 10px; font-size:12px; }
          .mobile-explore > summary { gap:6px; padding:11px 12px; font-size:14px; }
          .mobile-menu-items { grid-template-columns:1fr; }
        }
      `}</style>
    </header>
  );
}
