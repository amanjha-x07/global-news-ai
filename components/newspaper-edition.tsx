"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import IntelligenceEnginePanel from "@/components/intelligence-engine-panel";
import PersonalizedStoriesPanel from "@/components/personalized-stories-panel";

const publishers = [
  { id: "the-hindu", name: "The Hindu", language: "English", epaperUrl: "https://epaper.thehindu.com/reader" },
  { id: "times-of-india", name: "The Times of India", language: "English", epaperUrl: "https://epaper.indiatimes.com/" },
  { id: "indian-express", name: "The Indian Express", language: "English", epaperUrl: "https://pdf.indianexpress.com/ieepaper/" },
  { id: "hindustan-times", name: "Hindustan Times", language: "English", epaperUrl: "https://epaper.hindustantimes.com/" },
  { id: "economic-times", name: "The Economic Times", language: "English", epaperUrl: "https://epaper.indiatimes.com/" },
  { id: "dainik-bhaskar", name: "Dainik Bhaskar", language: "Hindi", epaperUrl: "https://epaper.bhaskar.com/" },
  { id: "dainik-jagran", name: "Dainik Jagran", language: "Hindi", epaperUrl: "https://epaper.jagran.com/epaper/" },
] as const;

type PublisherId = (typeof publishers)[number]["id"];

export default function NewspaperEdition() {
  const [publisherId, setPublisherId] = useState<PublisherId>("the-hindu");
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [readerFailed, setReaderFailed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      if (!session) {
        const next = window.location.pathname + window.location.search;
        window.location.replace(`/login?next=${encodeURIComponent(next)}`);
        return;
      }
      setAuthenticated(true);
      setCheckingSession(false);
    }).catch(() => {
      if (active) {
        const next = window.location.pathname + window.location.search;
        window.location.replace(`/login?next=${encodeURIComponent(next)}`);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        const next = window.location.pathname + window.location.search;
        window.location.replace(`/login?next=${encodeURIComponent(next)}`);
      } else if (active) {
        setAuthenticated(true);
        setCheckingSession(false);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("publisher");
    if (requested && publishers.some(item => item.id === requested)) {
      setPublisherId(requested as PublisherId);
    }
  }, []);

  const selected = useMemo(
    () => publishers.find(item => item.id === publisherId) || publishers[0],
    [publisherId]
  );

  function choosePublisher(value: string) {
    if (!publishers.some(item => item.id === value)) return;
    const next = value as PublisherId;
    setPublisherId(next);
    setReaderFailed(false);
    const url = new URL(window.location.href);
    url.searchParams.set("publisher", next);
    window.history.replaceState({}, "", url.toString());
  }

  if (checkingSession || !authenticated) {
    return (
      <main className="min-h-screen bg-[#f7f5f0] text-[#171717]">
        <SiteHeader />
        <div className="mx-auto max-w-3xl px-5 py-24 text-center">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">WorldBrief · Member access</p>
          <h1 className="mt-3 font-serif text-4xl">Opening your newspaper reader</h1>
          <p className="mt-3 text-sm text-[#77736d]">Checking your sign-in…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#dedede] text-[#171717]">
      <SiteHeader />
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6"><PersonalizedStoriesPanel section="Newspaper Edition" /></div>
      <section className="border-b border-[#d2cec6] bg-[#f7f5f0] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#a3292e]">WorldBrief · E-paper library</p>
            <h1 className="mt-1 font-serif text-2xl tracking-tight sm:text-3xl">{selected.name}</h1>
            <p className="mt-1 text-xs text-[#77736d]">{selected.language} edition · Official publisher reader</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="publisher-reader-select" className="sr-only">Choose newspaper</label>
            <select
              id="publisher-reader-select"
              value={publisherId}
              onChange={event => choosePublisher(event.target.value)}
              className="min-h-11 min-w-[190px] rounded-md border border-[#c9c4bb] bg-white px-3 text-sm font-semibold"
            >
              {publishers.map(item => <option key={item.id} value={item.id}>{item.name} · {item.language}</option>)}
            </select>
            <button
              type="button"
              onClick={() => { setReaderFailed(false); setRefreshKey(value => value + 1); }}
              className="min-h-11 rounded-md border border-[#c9c4bb] bg-white px-4 text-xs font-bold"
            >Reload reader ↻</button>
            <a
              href={selected.epaperUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-[#a3292e] px-4 text-xs font-bold text-white"
            >Open official e-paper ↗</a>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1600px] px-2 py-3 sm:px-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d1d1d1] bg-white px-3 py-2 text-[11px] text-[#555]">
          <span>Signed-in reader · No short preview timer</span>
          <span>For previous editions, use the date/archive controls inside the publisher's reader.</span>
        </div>
        <div className="relative min-h-[72vh] overflow-hidden border border-[#bdbdbd] bg-[#505050] shadow-sm sm:min-h-[calc(100vh-230px)]">
          {!readerFailed ? (
            <iframe
              key={`${publisherId}-${refreshKey}`}
              title={`${selected.name} official e-paper reader`}
              src={selected.epaperUrl}
              className="absolute inset-0 h-full min-h-[72vh] w-full border-0 bg-white sm:min-h-[calc(100vh-230px)]"
              onError={() => setReaderFailed(true)}
              allow="fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : null}
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-4 py-2 text-center text-[10px] text-white">
            If the publisher blocks embedded viewing, use “Open official e-paper”.
          </div>
        </div>
        <div className="mt-3 rounded-md border border-[#d1d1d1] bg-white p-3 text-xs leading-5 text-[#68645d]">
          <strong className="text-[#24221f]">Previous editions:</strong> Each newspaper controls its own archive, date range and reader permissions. After opening the official reader, choose its date/calendar option to view an older edition where the publisher makes it available. Subscription or sign-in requirements from that publisher may still apply.
        </div>
      </section>
    </main>
  );
}
