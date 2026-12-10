"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SessionCheckLoader } from "@/components/AuthShell";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { OptionChainTable } from "@/components/option-chain/OptionChainTable";
import { useRequireAuth } from "@/hooks/useSession";
import { ApiError, optionChainApi } from "@/services/api";
import type {
  OptionChainSnapshotDetail,
  OptionChainSnapshotSummary,
} from "@/types/option-chain.types";

function formatSnapshotTimeIst(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return `${date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  })} IST`;
}

function OptionChainDashboardContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const snapshotId = params?.id ?? "";
  const { user, loading: authLoading } = useRequireAuth();

  const [snapshot, setSnapshot] = useState<OptionChainSnapshotDetail | null>(
    null,
  );
  const [savedSnapshots, setSavedSnapshots] = useState<
    OptionChainSnapshotSummary[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user || !snapshotId) {
      return;
    }

    let active = true;

    Promise.all([optionChainApi.getById(snapshotId), optionChainApi.list()])
      .then(([detailRes, listRes]) => {
        if (!active) return;
        setSnapshot(detailRes.snapshot);
        setSavedSnapshots(listRes.snapshots);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to load option-chain snapshot.",
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, snapshotId, user]);

  if (authLoading || !user) {
    return <SessionCheckLoader label="Verifying your session..." />;
  }

  return (
    <DashboardShell user={user}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/option-chain"
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
          >
            &larr; Upload / All Snapshots
          </Link>
          {savedSnapshots.length > 1 ? (
            <select
              aria-label="Switch option-chain snapshot"
              value={snapshotId}
              onChange={(e) => {
                if (e.target.value) {
                  router.push(`/dashboard/option-chain/${e.target.value}`);
                }
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-400 focus:outline-none"
            >
              {savedSnapshots.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.symbol} · {item.expiry} · Spot {item.spotPrice}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        {snapshot ? (
          <Link
            href={`/dashboard/strategies/new?snapshotId=${encodeURIComponent(snapshot.id)}`}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            Build Strategy from Snapshot
          </Link>
        ) : null}
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-300"
        >
          <p className="font-semibold text-rose-200">
            Could not load option-chain snapshot
          </p>
          <p className="mt-1">{error}</p>
          <Link
            href="/dashboard/option-chain"
            className="mt-4 inline-flex rounded-lg border border-rose-400/40 px-3.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            Return to Option Chain Upload
          </Link>
        </div>
      ) : snapshot ? (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
                  Option Chain Snapshot
                </p>
                <h1 className="mt-1 text-2xl font-semibold text-white">
                  {snapshot.symbol} · Expiry {snapshot.expiry}
                </h1>
              </div>
              <span className="rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 font-mono text-xs text-slate-300">
                ID: {snapshot.id}
              </span>
            </div>

            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <dt className="text-xs text-slate-400">Symbol</dt>
                <dd className="mt-1 text-base font-semibold text-white">
                  {snapshot.symbol}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <dt className="text-xs text-slate-400">Expiry</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-slate-100">
                  {snapshot.expiry}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <dt className="text-xs text-slate-400">Spot Price</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-emerald-300">
                  {snapshot.spotPrice.toLocaleString("en-IN")}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <dt className="text-xs text-slate-400">Lot Size</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-slate-100">
                  {snapshot.lotSize}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <dt className="text-xs text-slate-400">Snapshot Time</dt>
                <dd className="mt-1 text-xs font-medium text-slate-200">
                  {formatSnapshotTimeIst(snapshot.snapshotTime)}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <dt className="text-xs text-slate-400">Total Option Records</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-emerald-300">
                  {snapshot.recordCount}
                </dd>
              </div>
            </dl>
          </section>

          <OptionChainTable snapshot={snapshot} />
        </div>
      ) : null}
    </DashboardShell>
  );
}

export default function OptionChainSnapshotDetailPage() {
  return (
    <Suspense
      fallback={<SessionCheckLoader label="Loading option chain dashboard..." />}
    >
      <OptionChainDashboardContent />
    </Suspense>
  );
}
