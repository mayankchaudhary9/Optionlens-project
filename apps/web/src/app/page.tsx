"use client";

import Link from "next/link";
import { OptionLensLogo } from "@/components/OptionLensLogo";
import { SessionCheckLoader } from "@/components/AuthShell";
import { useRedirectIfAuthenticated } from "@/hooks/useSession";

export default function HomePage() {
  const { checking } = useRedirectIfAuthenticated();

  if (checking) {
    return <SessionCheckLoader label="Loading OptionLens..." />;
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute top-1/4 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      <main className="relative w-full max-w-lg rounded-2xl border border-slate-800/90 bg-slate-900/75 p-8 text-center shadow-2xl shadow-black/40 backdrop-blur sm:p-10">
        <div className="flex justify-center">
          <OptionLensLogo />
        </div>

        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-white">
          Options Strategy Analyzer
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Sign in to your OptionLens account or register to access your
          protected strategy workspace.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/70 px-6 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:border-slate-600 hover:bg-slate-800"
          >
            Create Account
          </Link>
        </div>
      </main>
    </div>
  );
}
