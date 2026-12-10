"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SessionCheckLoader } from "@/components/AuthShell";
import { PayoffChart } from "@/components/charts/PayoffChart";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequireAuth } from "@/hooks/useSession";
import { ApiError, strategiesApi } from "@/services/api";
import type {
  ProfitLossBound,
  StrategyResultSnapshot,
} from "@/types/strategy.types";

function formatBound(bound: ProfitLossBound): string {
  if (bound.type === "UNLIMITED") {
    return "Unlimited";
  }
  const sign = bound.value > 0 ? "+" : bound.value < 0 ? "-" : "";
  return `${sign}${Math.abs(bound.value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatGreek(value: number, decimals = 4): string {
  return value.toFixed(decimals);
}

function StrategyResultsContent() {
  const params = useParams<{ id: string }>();
  const strategyId = params?.id ?? "";
  const { user, loading: authLoading } = useRequireAuth();

  const [result, setResult] = useState<StrategyResultSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [needsCalculation, setNeedsCalculation] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user || !strategyId) {
      return;
    }

    let active = true;
    strategiesApi
      .getResults(strategyId)
      .then((res) => {
        if (!active) return;
        setResult(res.result);
        setNeedsCalculation(false);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setNeedsCalculation(true);
          setError(null);
        } else {
          setError(
            err instanceof ApiError
              ? err.message
              : "Unable to load strategy results.",
          );
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, strategyId, user]);

  async function handleRecalculate() {
    if (!strategyId) return;
    setRecalculating(true);
    setError(null);
    try {
      const res = await strategiesApi.calculate(strategyId);
      setResult(res.result);
      setNeedsCalculation(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to calculate strategy results.",
      );
    } finally {
      setRecalculating(false);
    }
  }

  if (authLoading || !user) {
    return <SessionCheckLoader label="Verifying your session..." />;
  }

  return (
    <DashboardShell user={user}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/strategies"
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            &larr; All Strategies
          </Link>
          <Link
            href={`/dashboard/strategies/new?strategyId=${encodeURIComponent(strategyId)}`}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            Edit Strategy
          </Link>
        </div>

        <button
          type="button"
          onClick={() => void handleRecalculate()}
          disabled={recalculating || loading}
          className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
        >
          {recalculating ? "Calculating..." : "Recalculate Strategy"}
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-40 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-80 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
            <div className="h-80 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
          </div>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-300"
        >
          <p className="font-semibold text-rose-200">
            Strategy Calculation Error
          </p>
          <p className="mt-1">{error}</p>
        </div>
      ) : needsCalculation ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/60 p-10 text-center">
          <h1 className="text-xl font-semibold text-white">
            Strategy Not Calculated Yet
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Run Black-Scholes IV, Greeks, and Payoff modeling on the backend to
            generate and persist your results snapshot.
          </p>
          <button
            type="button"
            onClick={() => void handleRecalculate()}
            disabled={recalculating}
            className="mt-5 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            {recalculating ? "Calculating..." : "Calculate Strategy Now"}
          </button>
        </div>
      ) : result ? (
        <div className="space-y-6">
          {/* A. Strategy Summary */}
          <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
                  Strategy Results Dashboard
                </p>
                <h1 className="mt-1 text-2xl font-semibold text-white">
                  {result.strategyName}
                </h1>
              </div>
              <div className="text-right text-xs text-slate-400">
                <p>
                  Risk-Free Rate:{" "}
                  <span className="font-mono text-slate-200">
                    {(result.riskFreeRate * 100).toFixed(2)}%
                  </span>
                </p>
                <p className="mt-0.5">
                  Time to Expiry:{" "}
                  <span className="font-mono text-slate-200">
                    {(result.timeToExpiryYears * 365).toFixed(2)} days
                  </span>
                </p>
              </div>
            </div>

            {result.missingIvLegs.length > 0 ? (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                Implied volatility could not be solved from LTP for leg(s):{" "}
                {result.missingIvLegs.join(", ")} (market price outside
                Black-Scholes no-arbitrage bounds). Those legs default to N/A IV
                and intrinsic pricing in the theoretical curve.
              </div>
            ) : null}

            <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Symbol &amp; Expiry</dt>
                <dd className="mt-1 text-base font-semibold text-white">
                  {result.symbol}{" "}
                  <span className="font-mono text-sm text-slate-300">
                    · {result.expiry}
                  </span>
                </dd>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Spot Price &amp; Lot</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-slate-100">
                  {result.spotPrice.toLocaleString("en-IN")}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    (Lot {result.lotSize})
                  </span>
                </dd>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Net Premium</dt>
                <dd
                  className={`mt-1 font-mono text-base font-semibold ${
                    result.netPremiumTotal >= 0
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  {result.netPremiumTotal >= 0 ? "Credit " : "Debit "}
                  {Math.abs(result.netPremiumTotal).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </dd>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Breakeven Points</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-sky-300">
                  {result.breakevens.length > 0
                    ? result.breakevens
                        .map((be) => be.toLocaleString("en-IN"))
                        .join(" , ")
                    : "None"}
                </dd>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:col-span-2">
                <dt className="text-xs text-slate-400">Maximum Profit</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-emerald-300">
                  {formatBound(result.maxProfit)}
                </dd>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:col-span-2">
                <dt className="text-xs text-slate-400">Maximum Loss</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-rose-300">
                  {formatBound(result.maxLoss)}
                </dd>
              </div>
            </dl>
          </section>

          {/* B & C. Expiry Payoff Chart + Today's Theoretical P&L Chart */}
          <section className="grid gap-6 lg:grid-cols-2">
            <PayoffChart
              title="Expiry Payoff Curve"
              subtitle="Exact piecewise-linear strategy P&L at expiry with zero line, spot marker, and breakevens"
              points={result.expiryPayoff}
              spotPrice={result.spotPrice}
              breakevens={result.breakevens}
              lineColor="#34d399"
            />
            <PayoffChart
              title="Today's Theoretical P&L"
              subtitle="Black-Scholes repriced P&L curve across underlying prices using solved leg IVs"
              points={result.theoreticalPnl}
              spotPrice={result.spotPrice}
              lineColor="#38bdf8"
            />
          </section>

          {/* E. Net Greeks */}
          <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6">
            <h2 className="text-base font-semibold text-white">
              Net Strategy Greeks
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Position-signed and scaled by lots &times; lot size ({result.lotSize})
            </p>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Net Delta</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-white">
                  {formatGreek(result.netGreeks.delta, 3)}
                </dd>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Per 1-pt spot move
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Net Gamma</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-white">
                  {formatGreek(result.netGreeks.gamma, 5)}
                </dd>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Delta change / 1-pt move
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Net Theta</dt>
                <dd
                  className={`mt-1 font-mono text-lg font-semibold ${
                    result.netGreeks.theta >= 0
                      ? "text-emerald-300"
                      : "text-rose-300"
                  }`}
                >
                  {formatGreek(result.netGreeks.theta, 2)}
                </dd>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Per calendar day
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Net Vega</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-white">
                  {formatGreek(result.netGreeks.vega, 2)}
                </dd>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Per 1% IV change
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <dt className="text-xs text-slate-400">Net Rho</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-white">
                  {formatGreek(result.netGreeks.rho, 2)}
                </dd>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Per 1% rate change
                </p>
              </div>
            </dl>
          </section>

          {/* D. Individual Legs Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70">
            <div className="border-b border-slate-800 px-6 py-4">
              <h2 className="text-base font-semibold text-white">
                Individual Legs Breakdown
              </h2>
              <p className="text-xs text-slate-400">
                Solved IV and position-scaled Greeks per leg
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-right text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3 text-left">Leg</th>
                    <th className="px-3 py-3 text-left">Position</th>
                    <th className="px-3 py-3 text-left">Type</th>
                    <th className="px-3 py-3">Strike</th>
                    <th className="px-3 py-3">Lots</th>
                    <th className="px-3 py-3">LTP</th>
                    <th className="px-3 py-3">IV</th>
                    <th className="px-3 py-3">Delta</th>
                    <th className="px-3 py-3">Gamma</th>
                    <th className="px-3 py-3">Theta</th>
                    <th className="px-3 py-3">Vega</th>
                    <th className="px-4 py-3">Rho</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono">
                  {result.legs.map((leg) => (
                    <tr key={leg.legOrder} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 text-left font-semibold text-white">
                        #{leg.legOrder}
                      </td>
                      <td className="px-3 py-3 text-left">
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-semibold ${
                            leg.position === "BUY"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {leg.position}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-left text-slate-200">
                        {leg.optionType}
                      </td>
                      <td className="px-3 py-3 text-white">{leg.strike}</td>
                      <td className="px-3 py-3 text-slate-300">{leg.lots}</td>
                      <td className="px-3 py-3 text-slate-200">
                        {leg.ltp.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-sky-300">
                        {leg.impliedVolatility !== null
                          ? `${(leg.impliedVolatility * 100).toFixed(2)}%`
                          : "N/A"}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {formatGreek(leg.delta, 3)}
                      </td>
                      <td className="px-3 py-3 text-slate-300">
                        {formatGreek(leg.gamma, 5)}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {formatGreek(leg.theta, 2)}
                      </td>
                      <td className="px-3 py-3 text-slate-200">
                        {formatGreek(leg.vega, 2)}
                      </td>
                      <td className="px-4 py-3 text-slate-200">
                        {formatGreek(leg.rho, 2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}
    </DashboardShell>
  );
}

export default function StrategyResultsPage() {
  return (
    <Suspense
      fallback={<SessionCheckLoader label="Loading strategy results..." />}
    >
      <StrategyResultsContent />
    </Suspense>
  );
}
