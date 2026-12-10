"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SessionCheckLoader } from "@/components/AuthShell";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequireAuth } from "@/hooks/useSession";
import { ApiError, strategiesApi } from "@/services/api";
import type { StrategyDetail } from "@/types/strategy.types";

export default function StrategiesListPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();

  const [strategies, setStrategies] = useState<StrategyDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) {
      return;
    }

    let active = true;
    strategiesApi
      .list()
      .then((res) => {
        if (!active) return;
        setStrategies(res.strategies);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to load saved strategies.",
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, user]);

  async function handleCalculateAndOpen(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await strategiesApi.calculate(id);
      router.push(`/dashboard/strategies/${id}/results`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to calculate strategy results.",
      );
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await strategiesApi.remove(id);
      setStrategies((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to delete strategy.",
      );
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || !user) {
    return <SessionCheckLoader label="Verifying your session..." />;
  }

  return (
    <DashboardShell user={user}>
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Saved Strategies
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              PostgreSQL-persisted option strategies linked to your uploaded
              option-chain snapshots.
            </p>
          </div>
          <Link
            href="/dashboard/strategies/new"
            className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            + New Strategy
          </Link>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="mt-6 space-y-3">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-xl bg-slate-800/60"
              />
            ))}
          </div>
        ) : strategies.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-10 text-center">
            <p className="text-sm font-medium text-slate-300">
              No strategies saved yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first multi-leg strategy from any uploaded option
              chain.
            </p>
            <Link
              href="/dashboard/strategies/new"
              className="mt-4 inline-flex rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Open Strategy Builder
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {strategies.map((strategy) => (
              <div
                key={strategy.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-semibold text-white">
                      {strategy.name}
                    </h2>
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-emerald-300">
                      {strategy.symbol} · {strategy.expiry}
                    </span>
                    <span className="rounded bg-slate-800/80 px-2 py-0.5 text-xs text-slate-300">
                      {strategy.legs.length} leg(s)
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-slate-400">
                    {strategy.legs
                      .map(
                        (leg) =>
                          `${leg.position} ${leg.lots}× ${leg.strike}${leg.optionType} @ ${leg.ltp}`,
                      )
                      .join("  |  ")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCalculateAndOpen(strategy.id)}
                    disabled={busyId === strategy.id}
                    className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {busyId === strategy.id ? "Working..." : "Calculate & View"}
                  </button>
                  <Link
                    href={`/dashboard/strategies/new?strategyId=${encodeURIComponent(strategy.id)}`}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDelete(strategy.id)}
                    disabled={busyId === strategy.id}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </DashboardShell>
  );
}
