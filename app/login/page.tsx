"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ensureUserProfile } from "@/lib/supabase/profile";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: requestError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true }
      });
      if (requestError) throw requestError;
      setStep("code");
      setMessage("A one-time sign-in code has been sent if this address can receive email.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the sign-in code.");
    } finally { setBusy(false); }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(), token: code.trim(), type: "email"
      });
      if (verifyError) throw verifyError;
      if (data.user) await ensureUserProfile(data.user);
      const requestedPath = new URLSearchParams(window.location.search).get("next");
      const destination = requestedPath?.startsWith("/") && !requestedPath.startsWith("//") ? requestedPath : "/";
      window.location.assign(destination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The code could not be verified.");
    } finally { setBusy(false); }
  }

  async function googleSignIn() {
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth/callback" + (new URLSearchParams(window.location.search).get("next") ? "?next=" + encodeURIComponent(new URLSearchParams(window.location.search).get("next")!) : "") }
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in could not start.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] px-4 py-10 text-[#171717]">
      <section className="w-full max-w-md rounded-3xl border border-stone-300 bg-[#eeece6] p-7 shadow-xl sm:p-9">
        <Link href="/" className="text-sm font-bold text-[#a3292e]">← WorldBrief</Link>
        <p className="mt-8 text-xs font-bold uppercase tracking-[.2em] text-[#a3292e]">Your world. Your perspective.</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">Sign in or create account</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">Use Google or receive a one-time code by email. Your news preferences will be saved to your account.</p>
        <button type="button" onClick={googleSignIn} disabled={busy} className="mt-7 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold hover:bg-[#f7f5f0] disabled:opacity-60">
          Continue with Google
        </button>
        <div className="my-6 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />OR WITH EMAIL<span className="h-px flex-1 bg-slate-200" /></div>
        {step === "email" ? (
          <form onSubmit={sendCode} className="space-y-4">
            <label className="block text-sm font-semibold">Email address<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-red-100" /></label>
            <button disabled={busy} className="w-full rounded-xl bg-[#a3292e] px-4 py-3 text-sm font-bold text-white hover:bg-[#842126] disabled:opacity-60">{busy ? "Sending…" : "Send email code"}</button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="space-y-4">
            <p className="text-sm text-slate-600">Enter the code sent to <strong>{email}</strong>.</p>
            <label className="block text-sm font-semibold">One-time code<input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter code" className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal tracking-widest outline-none focus:border-blue-600 focus:ring-2 focus:ring-red-100" /></label>
            <button disabled={busy} className="w-full rounded-xl bg-[#a3292e] px-4 py-3 text-sm font-bold text-white hover:bg-[#842126] disabled:opacity-60">{busy ? "Verifying…" : "Verify and sign in"}</button>
            <button type="button" onClick={() => { setStep("email"); setCode(""); setMessage(""); setError(""); }} className="w-full text-sm font-semibold text-slate-600">Use a different email</button>
          </form>
        )}
        {message && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <p className="mt-7 text-xs leading-5 text-slate-500">Never share sign-in codes. Use an email account you control.</p>
      </section>
    </main>
  );
}
