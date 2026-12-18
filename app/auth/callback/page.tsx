"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ensureUserProfile } from "@/lib/supabase/profile";

export default function AuthCallbackPage() {
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function finishSignIn() {
      try {
        const supabase = getSupabaseBrowserClient();
        const params = new URLSearchParams(window.location.search);
        const authError = params.get("error_description") || params.get("error");
        if (authError) throw new Error(authError);
        const authCode = params.get("code");
        if (authCode) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(authCode);
          if (exchangeError) throw exchangeError;
        }
        const { data, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!data.user) throw new Error("No signed-in user was returned. Please try again.");
        await ensureUserProfile(data.user);
        const requestedPath = params.get("next");
        const destination = requestedPath?.startsWith("/") && !requestedPath.startsWith("//") ? requestedPath : "/";
        window.location.replace(destination);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Sign-in could not be completed.");
      }
    }
    void finishSignIn();
    return () => { active = false; };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 text-center">
        <h1 className="text-2xl font-black">Completing sign-in</h1>
        {error ? (
          <>
            <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>
            <Link href="/login" className="mt-6 inline-block rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">Back to sign in</Link>
          </>
        ) : <p className="mt-3 text-sm text-slate-600">Please wait while we securely finish your session…</p>}
      </section>
    </main>
  );
}
