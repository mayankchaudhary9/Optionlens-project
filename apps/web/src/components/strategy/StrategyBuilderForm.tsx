"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ApiError, optionChainApi, strategiesApi } from "@/services/api";
import type { OptionChainSnapshotDetail, OptionChainSnapshotSummary } from "@/types/option-chain.types";
import type { StrategyLegInput } from "@/types/strategy.types";
import { buildPresetLegs, type StrategyPresetId } from "./strategy-presets";

interface StrategyBuilderFormProps {
  initialSnapshotId?: string;
  editingStrategyId?: string;
}

function getDefaultLegForSnapshot(
  snapshot: OptionChainSnapshotDetail | null,
): StrategyLegInput {
  if (!snapshot || snapshot.records.length === 0) {
    return { position: "BUY", optionType: "CE", strike: 0, lots: 1 };
  }

  const ceRecords = snapshot.records
    .filter((r) => r.type === "CE")
    .sort((a, b) => Math.abs(a.strike - snapshot.spotPrice) - Math.abs(b.strike - snapshot.spotPrice));

  const first = ceRecords[0] ?? snapshot.records[0];
  return {
    position: "BUY",
    optionType: first.type,
    strike: first.strike,
    lots: 1,
  };
}

export function StrategyBuilderForm({
  initialSnapshotId,
  editingStrategyId,
}: StrategyBuilderFormProps) {
  const router = useRouter();

  const [snapshots, setSnapshots] = useState<OptionChainSnapshotSummary[]>([]);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState(
    initialSnapshotId ?? "",
  );
  const [selectedSnapshot, setSelectedSnapshot] =
    useState<OptionChainSnapshotDetail | null>(null);

  const [strategyName, setStrategyName] = useState("");
  const [legs, setLegs] = useState<StrategyLegInput[]>([]);
  const [savedStrategyId, setSavedStrategyId] = useState<string | null>(
    editingStrategyId ?? null,
  );

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingSnapshot, setLoadingSnapshot] = useState(false);
  const [submittingMode, setSubmittingMode] = useState<
    "save" | "calculate" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      try {
        const listRes = await optionChainApi.list();
        if (!active) return;
        setSnapshots(listRes.snapshots);

        if (editingStrategyId) {
          const stratRes = await strategiesApi.getById(editingStrategyId);
          if (!active) return;
          const strat = stratRes.strategy;
          setSavedStrategyId(strat.id);
          setStrategyName(strat.name);
          setSelectedSnapshotId(strat.snapshotId);
          const snapRes = await optionChainApi.getById(strat.snapshotId);
          if (!active) return;
          setSelectedSnapshot(snapRes.snapshot);
          setLegs(
            strat.legs.map((leg) => ({
              position: leg.position,
              optionType: leg.optionType,
              strike: leg.strike,
              lots: leg.lots,
            })),
          );
        } else {
          const targetId =
            initialSnapshotId &&
            listRes.snapshots.some((item) => item.id === initialSnapshotId)
              ? initialSnapshotId
              : (listRes.snapshots[0]?.id ?? "");

          setSelectedSnapshotId(targetId);
          if (targetId) {
            const snapRes = await optionChainApi.getById(targetId);
            if (!active) return;
            setSelectedSnapshot(snapRes.snapshot);
            setLegs([getDefaultLegForSnapshot(snapRes.snapshot)]);
          }
        }

        setLoadingInit(false);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to load snapshots for the strategy builder.",
        );
        setLoadingInit(false);
      }
    }

    void loadInitialData();

    return () => {
      active = false;
    };
  }, [editingStrategyId, initialSnapshotId]);

  async function handleSnapshotChange(nextSnapshotId: string) {
    setSelectedSnapshotId(nextSnapshotId);
    setError(null);
    setSuccessMessage(null);
    if (!nextSnapshotId) {
      setSelectedSnapshot(null);
      setLegs([]);
      return;
    }

    setLoadingSnapshot(true);
    try {
      const res = await optionChainApi.getById(nextSnapshotId);
      setSelectedSnapshot(res.snapshot);
      setLegs([getDefaultLegForSnapshot(res.snapshot)]);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load selected option-chain snapshot.",
      );
    } finally {
      setLoadingSnapshot(false);
    }
  }

  const quoteMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!selectedSnapshot) {
      return map;
    }
    for (const record of selectedSnapshot.records) {
      map.set(`${record.strike}:${record.type}`, record.ltp);
    }
    return map;
  }, [selectedSnapshot]);

  const strikesByType = useMemo(() => {
    const ce: number[] = [];
    const pe: number[] = [];
    if (!selectedSnapshot) {
      return { CE: ce, PE: pe };
    }
    for (const record of selectedSnapshot.records) {
      if (record.type === "CE") {
        ce.push(record.strike);
      } else {
        pe.push(record.strike);
      }
    }
    ce.sort((a, b) => a - b);
    pe.sort((a, b) => a - b);
    return { CE: ce, PE: pe };
  }, [selectedSnapshot]);

  const netPremiumSummary = useMemo(() => {
    if (!selectedSnapshot || legs.length === 0) {
      return null;
    }

    // Positive netCashflowPerUnit = net credit (received); negative = net debit (paid)
    let netCashflowPerUnit = 0;
    for (const leg of legs) {
      const ltp = quoteMap.get(`${leg.strike}:${leg.optionType}`);
      if (ltp === undefined || !Number.isFinite(leg.lots) || leg.lots < 1) {
        return null;
      }
      const sign = leg.position === "SELL" ? 1 : -1;
      netCashflowPerUnit += sign * ltp * leg.lots;
    }

    const totalCashflow = netCashflowPerUnit * selectedSnapshot.lotSize;
    return {
      netCashflowPerUnit,
      totalCashflow,
    };
  }, [legs, quoteMap, selectedSnapshot]);

  function handleApplyPreset(preset: StrategyPresetId) {
    if (!selectedSnapshot) return;
    setError(null);
    setSuccessMessage(null);

    const result = buildPresetLegs(preset, selectedSnapshot);
    if (result.error) {
      setError(result.error);
      return;
    }

    setLegs(result.legs);
    setStrategyName((prev) =>
      !prev.trim() ||
      prev === "Long Straddle" ||
      prev === "Bull Call Spread" ||
      prev === "Iron Condor"
        ? result.name
        : prev,
    );
  }

  function handleAddLeg() {
    if (!selectedSnapshot || legs.length >= 4) return;
    setError(null);
    setLegs((prev) => [...prev, getDefaultLegForSnapshot(selectedSnapshot)]);
  }

  function handleRemoveLeg(index: number) {
    if (legs.length <= 1) return;
    setError(null);
    setLegs((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleLegChange(
    index: number,
    patch: Partial<StrategyLegInput>,
  ) {
    setError(null);
    setSuccessMessage(null);
    setLegs((prev) =>
      prev.map((leg, idx) => {
        if (idx !== index) return leg;
        const updated = { ...leg, ...patch };
        if (patch.optionType && selectedSnapshot) {
          const validStrikes = strikesByType[patch.optionType];
          if (!validStrikes.includes(updated.strike)) {
            updated.strike = validStrikes[0] ?? 0;
          }
        }
        return updated;
      }),
    );
  }

  function validateForm(): string | null {
    if (!selectedSnapshot) {
      return "Please select an option-chain snapshot.";
    }
    if (!strategyName.trim()) {
      return "Please enter a strategy name.";
    }
    if (legs.length < 1 || legs.length > 4) {
      return "A strategy must have between 1 and 4 legs.";
    }

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      if (!Number.isInteger(leg.lots) || leg.lots < 1) {
        return `Leg ${i + 1}: Lots must be a whole number of at least 1.`;
      }
      if (!quoteMap.has(`${leg.strike}:${leg.optionType}`)) {
        return `Leg ${i + 1}: ${leg.optionType} strike ${leg.strike} is not in the selected option chain.`;
      }
    }

    return null;
  }

  async function persistStrategy(): Promise<string> {
    const payload = {
      snapshotId: selectedSnapshotId,
      name: strategyName.trim(),
      legs,
    };

    if (savedStrategyId) {
      const updated = await strategiesApi.update(savedStrategyId, payload);
      return updated.strategy.id;
    }

    const created = await strategiesApi.create(payload);
    setSavedStrategyId(created.strategy.id);
    return created.strategy.id;
  }

  async function handleSaveStrategy() {
    setError(null);
    setSuccessMessage(null);
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmittingMode("save");
    try {
      const id = await persistStrategy();
      setSuccessMessage(`Strategy saved (ID: ${id}).`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to save strategy.",
      );
    } finally {
      setSubmittingMode(null);
    }
  }

  async function handleCalculateStrategy() {
    setError(null);
    setSuccessMessage(null);
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmittingMode("calculate");
    try {
      const id = await persistStrategy();
      await strategiesApi.calculate(id);
      router.push(`/dashboard/strategies/${id}/results`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to calculate strategy results.",
      );
      setSubmittingMode(null);
    }
  }

  if (loadingInit) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
        <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (snapshots.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center">
        <h1 className="text-xl font-semibold text-white">
          Upload an Option Chain First
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Strategies are built from uploaded option-chain snapshots. Upload a CSV
          snapshot to unlock the Strategy Builder.
        </p>
        <Link
          href="/dashboard/option-chain"
          className="mt-5 inline-flex rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Go to Option Chain Upload
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              {editingStrategyId ? "Edit Strategy" : "Strategy Builder"}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Select an option-chain snapshot, configure 1–4 legs or apply a
              preset, and calculate Greeks &amp; payoff curves.
            </p>
          </div>
          <Link
            href="/dashboard/strategies"
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            View Saved Strategies
          </Link>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
          >
            {error}
          </div>
        ) : null}

        {successMessage ? (
          <div className="mt-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            {successMessage}
          </div>
        ) : null}

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="sb-snapshot"
              className="block text-sm font-medium text-slate-200"
            >
              Option-Chain Snapshot
            </label>
            <select
              id="sb-snapshot"
              value={selectedSnapshotId}
              onChange={(e) => void handleSnapshotChange(e.target.value)}
              disabled={loadingSnapshot || submittingMode !== null}
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            >
              {snapshots.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.symbol} · {item.expiry} · Spot {item.spotPrice} · Lot{" "}
                  {item.lotSize}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sb-name"
              className="block text-sm font-medium text-slate-200"
            >
              Strategy Name
            </label>
            <input
              id="sb-name"
              type="text"
              value={strategyName}
              onChange={(e) => setStrategyName(e.target.value)}
              placeholder="e.g. Bull Call Spread"
              disabled={submittingMode !== null}
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
          </div>
        </div>

        {selectedSnapshot ? (
          <dl className="mt-4 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <dt className="text-xs text-slate-400">Symbol</dt>
              <dd className="mt-0.5 text-sm font-semibold text-white">
                {selectedSnapshot.symbol}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <dt className="text-xs text-slate-400">Expiry</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
                {selectedSnapshot.expiry}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <dt className="text-xs text-slate-400">Spot Price</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-emerald-300">
                {selectedSnapshot.spotPrice.toLocaleString("en-IN")}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <dt className="text-xs text-slate-400">Lot Size</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
                {selectedSnapshot.lotSize}
              </dd>
            </div>
          </dl>
        ) : null}

        <div className="mt-6 border-t border-slate-800 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-200">
                Strategy Presets
              </h2>
              <p className="text-xs text-slate-400">
                Auto-populate legs from the selected snapshot (fully editable
                afterward).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleApplyPreset("long-straddle")}
                disabled={!selectedSnapshot || submittingMode !== null}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
              >
                Long Straddle
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset("bull-call-spread")}
                disabled={!selectedSnapshot || submittingMode !== null}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
              >
                Bull Call Spread
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset("iron-condor")}
                disabled={!selectedSnapshot || submittingMode !== null}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
              >
                Iron Condor
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Strategy Legs ({legs.length}/4)
            </h2>
            <p className="text-xs text-slate-400">
              Strikes and LTP values are bound directly to the selected option
              chain.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddLeg}
            disabled={!selectedSnapshot || legs.length >= 4 || submittingMode !== null}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
          >
            + Add Leg
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {legs.map((leg, index) => {
            const validStrikes = strikesByType[leg.optionType];
            const derivedLtp = quoteMap.get(`${leg.strike}:${leg.optionType}`);

            return (
              <div
                key={`leg-${index}`}
                className="grid items-end gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-2 lg:grid-cols-12"
              >
                <div className="lg:col-span-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Leg {index + 1}
                  </span>
                </div>

                <div className="space-y-1 lg:col-span-2">
                  <label className="block text-xs text-slate-400">
                    Position
                  </label>
                  <select
                    value={leg.position}
                    onChange={(e) =>
                      handleLegChange(index, {
                        position: e.target.value as "BUY" | "SELL",
                      })
                    }
                    disabled={submittingMode !== null}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="BUY">BUY</option>
                    <option value="SELL">SELL</option>
                  </select>
                </div>

                <div className="space-y-1 lg:col-span-2">
                  <label className="block text-xs text-slate-400">Type</label>
                  <select
                    value={leg.optionType}
                    onChange={(e) =>
                      handleLegChange(index, {
                        optionType: e.target.value as "CE" | "PE",
                      })
                    }
                    disabled={submittingMode !== null}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="CE">CE</option>
                    <option value="PE">PE</option>
                  </select>
                </div>

                <div className="space-y-1 lg:col-span-3">
                  <label className="block text-xs text-slate-400">Strike</label>
                  <select
                    value={leg.strike}
                    onChange={(e) =>
                      handleLegChange(index, {
                        strike: Number(e.target.value),
                      })
                    }
                    disabled={submittingMode !== null || validStrikes.length === 0}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm text-slate-100 focus:border-emerald-400 focus:outline-none"
                  >
                    {validStrikes.length === 0 ? (
                      <option value={0}>No strikes</option>
                    ) : (
                      validStrikes.map((strike) => (
                        <option key={strike} value={strike}>
                          {strike}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="space-y-1 lg:col-span-1">
                  <label className="block text-xs text-slate-400">Lots</label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={leg.lots}
                    onChange={(e) =>
                      handleLegChange(index, {
                        lots: Math.max(1, Number.parseInt(e.target.value || "1", 10) || 1),
                      })
                    }
                    disabled={submittingMode !== null}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm text-slate-100 focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div className="space-y-1 lg:col-span-2">
                  <span className="block text-xs text-slate-400">
                    Snapshot LTP
                  </span>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 font-mono text-sm text-emerald-300">
                    {derivedLtp !== undefined
                      ? derivedLtp.toFixed(2)
                      : "Unavailable"}
                  </div>
                </div>

                <div className="flex justify-end lg:col-span-1">
                  <button
                    type="button"
                    onClick={() => handleRemoveLeg(index)}
                    disabled={legs.length <= 1 || submittingMode !== null}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col justify-between gap-4 border-t border-slate-800 pt-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Estimated Net Premium
            </p>
            {netPremiumSummary ? (
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <span
                  className={`font-mono text-lg font-semibold ${
                    netPremiumSummary.totalCashflow >= 0
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  {netPremiumSummary.totalCashflow >= 0
                    ? `Net Credit ${netPremiumSummary.totalCashflow.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : `Net Debit ${Math.abs(netPremiumSummary.totalCashflow).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                </span>
                <span className="font-mono text-xs text-slate-400">
                  ({netPremiumSummary.netCashflowPerUnit >= 0 ? "+" : ""}
                  {netPremiumSummary.netCashflowPerUnit.toFixed(2)} / unit ×{" "}
                  {selectedSnapshot?.lotSize} lot size)
                </span>
              </div>
            ) : (
              <p className="mt-1 text-sm text-slate-500">—</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSaveStrategy()}
              disabled={submittingMode !== null}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-60"
            >
              {submittingMode === "save" ? "Saving..." : "Save Strategy"}
            </button>
            <button
              type="button"
              onClick={() => void handleCalculateStrategy()}
              disabled={submittingMode !== null}
              className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
            >
              {submittingMode === "calculate"
                ? "Calculating..."
                : "Calculate Strategy"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
