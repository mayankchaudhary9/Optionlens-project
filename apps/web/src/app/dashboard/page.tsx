"use client";

import Link from "next/link";
import { SessionCheckLoader } from "@/components/AuthShell";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequireAuth } from "@/hooks/useSession";

export default function DashboardPage() {
  const { user, loading } = useRequireAuth();

  if (loading || !user) {
    return <SessionCheckLoader label="Verifying your session..." />;
  }

  return (
    <DashboardShell user={user}>
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          Authenticated Session
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Welcome, {user.name}
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Signed in as <span className="font-mono text-slate-200">{user.email}</span>
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-slate-900/60 p-6">
          <div>
            <span className="inline-flex rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
              Phase 1 Active
            </span>
            <h2 className="mt-3 text-lg font-semibold text-white">
              Option Chain CSV Upload
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-400">
              Upload option-chain CSV files with symbol, expiry, spot price, lot
              size, and snapshot timestamp metadata. Validated snapshots are
              saved to MongoDB.
            </p>
          </div>
          <div className="mt-6">
            <Link
              href="/dashboard/option-chain"
              className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              Upload Option Chain CSV
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-slate-900/60 p-6">
          <div>
            <span className="inline-flex rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
              Step 2 · Strategies
            </span>
            <h2 className="mt-3 text-lg font-semibold text-white">
              Strategy Builder &amp; Analytics
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-400">
              Build 1–4 leg strategies or apply Long Straddle, Bull Call Spread,
              and Iron Condor presets, then inspect Black-Scholes Greeks and
              payoff curves.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/dashboard/strategies/new"
              className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              New Strategy
            </Link>
            <Link
              href="/dashboard/strategies"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
            >
              Saved Strategies
            </Link>
          </div>
        </div>
      </section>
    </DashboardShell>
  );
}
