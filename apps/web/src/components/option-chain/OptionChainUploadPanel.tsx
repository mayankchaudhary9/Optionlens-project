"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { ApiError, optionChainApi } from "@/services/api";
import type {
  CsvRowValidationError,
  OptionChainSnapshotSummary,
} from "@/types/option-chain.types";

const SAMPLE_CSV = [
  "symbol,expiry,strike,type,ltp,bid,ask,oi",
  "NIFTY,2026-12-31,25000,CE,150,148,152,12000",
  "NIFTY,2026-12-31,25000,PE,130,128,132,15000",
  "NIFTY,2026-12-31,25100,CE,100,98,102,10000",
  "NIFTY,2026-12-31,25100,PE,180,178,182,11000",
].join("\n");

function formatDefaultDateTimeLocal(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function formatReadableDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function OptionChainUploadPanel() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [symbol, setSymbol] = useState("NIFTY");
  const [expiry, setExpiry] = useState("2026-12-31");
  const [spotPrice, setSpotPrice] = useState("");
  const [lotSize, setLotSize] = useState("75");
  const [snapshotTime, setSnapshotTime] = useState(formatDefaultDateTimeLocal);

  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<CsvRowValidationError[]>([]);

  const [snapshots, setSnapshots] = useState<OptionChainSnapshotSummary[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(true);
  const [snapshotsError, setSnapshotsError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleRefreshSnapshots = useCallback(async () => {
    setLoadingSnapshots(true);
    setSnapshotsError(null);
    try {
      const response = await optionChainApi.list();
      setSnapshots(response.snapshots);
    } catch (error) {
      if (error instanceof ApiError) {
        setSnapshotsError(error.message);
      } else {
        setSnapshotsError("Unable to load saved option-chain snapshots.");
      }
    } finally {
      setLoadingSnapshots(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    optionChainApi
      .list()
      .then((response) => {
        if (!active) return;
        setSnapshots(response.snapshots);
        setSnapshotsError(null);
        setLoadingSnapshots(false);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError) {
          setSnapshotsError(error.message);
        } else {
          setSnapshotsError("Unable to load saved option-chain snapshots.");
        }
        setLoadingSnapshots(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleFileSelection(file: File | null) {
    setApiError(null);
    setRowErrors([]);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setApiError("Please select a valid .csv file.");
      return;
    }

    setSelectedFile(file);
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    handleFileSelection(file);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    handleFileSelection(file);
  }

  function handleDownloadSampleCsv() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sample-nifty-option-chain.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError(null);
    setRowErrors([]);

    if (!selectedFile) {
      setApiError("Please select or drop a CSV file before uploading.");
      return;
    }

    const trimmedSymbol = symbol.trim().toUpperCase();
    const numericSpot = Number(spotPrice);
    const numericLotSize = Number(lotSize);

    if (!trimmedSymbol) {
      setApiError("Symbol is required (e.g. NIFTY or BANKNIFTY).");
      return;
    }
    if (!expiry) {
      setApiError("Expiry date is required.");
      return;
    }
    if (!Number.isFinite(numericSpot) || numericSpot <= 0) {
      setApiError("Spot price must be a number greater than 0.");
      return;
    }
    if (!Number.isInteger(numericLotSize) || numericLotSize < 1) {
      setApiError("Lot size must be a whole number of at least 1.");
      return;
    }
    if (!snapshotTime) {
      setApiError("Snapshot time is required.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("symbol", trimmedSymbol);
    formData.append("expiry", expiry);
    formData.append("spotPrice", String(numericSpot));
    formData.append("lotSize", String(numericLotSize));
    formData.append("snapshotTime", snapshotTime);

    setSubmitting(true);
    try {
      const response = await optionChainApi.upload(formData);
      router.push(`/dashboard/option-chain/${response.snapshot.id}`);
    } catch (error) {
      if (error instanceof ApiError) {
        setApiError(error.message);
        if (error.rowErrors && error.rowErrors.length > 0) {
          setRowErrors(error.rowErrors);
        } else if (error.details && error.details.length > 1) {
          setRowErrors(
            error.details.map((msg, index) => ({
              row: index + 1,
              field: "metadata",
              message: msg,
            })),
          );
        }
      } else {
        setApiError("Failed to upload option-chain CSV. Please try again.");
      }
      setSubmitting(false);
    }
  }

  async function handleDeleteSnapshot(id: string) {
    setDeletingId(id);
    setSnapshotsError(null);
    try {
      await optionChainApi.remove(id);
      setSnapshots((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      if (error instanceof ApiError) {
        setSnapshotsError(error.message);
      } else {
        setSnapshotsError("Unable to delete snapshot.");
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Upload Option Chain CSV
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Provide market metadata and upload a CSV containing{" "}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-emerald-300">
                symbol,expiry,strike,type,ltp,bid,ask,oi
              </code>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800"
          >
            Download Sample CSV
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
          {apiError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
            >
              <p className="font-semibold text-rose-300">{apiError}</p>
              {rowErrors.length > 0 ? (
                <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto border-t border-rose-500/20 pt-3 font-mono text-xs">
                  {rowErrors.map((err, idx) => (
                    <li
                      key={`${err.row}-${err.field}-${idx}`}
                      className="flex flex-wrap items-baseline gap-2"
                    >
                      <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300">
                        Row {err.row}
                      </span>
                      <span className="text-slate-400">[{err.field}]</span>
                      <span className="text-rose-200">{err.message}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? "border-emerald-400 bg-emerald-500/10"
                : "border-slate-700/80 bg-slate-950/60 hover:border-slate-600"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileInputChange}
              disabled={submitting}
              className="sr-only"
              aria-label="Option chain CSV file"
            />

            <div className="mx-auto flex max-w-md flex-col items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              </div>

              {selectedFile ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-emerald-300">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-400">
                    {(selectedFile.size / 1024).toFixed(2)} KB ready for
                    validation
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-200">
                    Drag and drop your option-chain CSV file here
                  </p>
                  <p className="text-xs text-slate-400">
                    Maximum file size 5 MB · Required columns: symbol, expiry,
                    strike, type, ltp, bid, ask, oi
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={submitting}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:border-slate-600 hover:bg-slate-700 disabled:opacity-60"
                >
                  {selectedFile ? "Change CSV" : "Upload CSV"}
                </button>
                {selectedFile ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = "";
                      }
                    }}
                    disabled={submitting}
                    className="rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-200"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <label
                htmlFor="oc-symbol"
                className="block text-sm font-medium text-slate-200"
              >
                Symbol
              </label>
              <input
                id="oc-symbol"
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder="NIFTY"
                disabled={submitting}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="oc-expiry"
                className="block text-sm font-medium text-slate-200"
              >
                Expiry Date
              </label>
              <input
                id="oc-expiry"
                type="date"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                disabled={submitting}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="oc-spot"
                className="block text-sm font-medium text-slate-200"
              >
                Spot Price
              </label>
              <input
                id="oc-spot"
                type="number"
                step="any"
                min="0.01"
                value={spotPrice}
                onChange={(e) => setSpotPrice(e.target.value)}
                placeholder="25040"
                disabled={submitting}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="oc-lot-size"
                className="block text-sm font-medium text-slate-200"
              >
                Lot Size
              </label>
              <input
                id="oc-lot-size"
                type="number"
                step="1"
                min="1"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                placeholder="75"
                disabled={submitting}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="oc-snapshot-time"
                className="block text-sm font-medium text-slate-200"
              >
                Snapshot Time (IST)
              </label>
              <input
                id="oc-snapshot-time"
                type="datetime-local"
                value={snapshotTime}
                onChange={(e) => setSnapshotTime(e.target.value)}
                disabled={submitting}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-800/80 pt-4">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950/30 border-t-slate-950" />
                  Validating &amp; Uploading...
                </>
              ) : (
                "Upload and Validate"
              )}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Your Saved Option-Chain Snapshots
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Snapshots stored in MongoDB for your account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRefreshSnapshots()}
            disabled={loadingSnapshots}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-60"
          >
            Refresh
          </button>
        </div>

        {snapshotsError ? (
          <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {snapshotsError}
          </div>
        ) : null}

        {loadingSnapshots ? (
          <div className="mt-6 space-y-3">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-16 animate-pulse rounded-xl bg-slate-800/60"
              />
            ))}
          </div>
        ) : snapshots.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-8 text-center">
            <p className="text-sm font-medium text-slate-300">
              No option-chain snapshots uploaded yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Upload a valid CSV above to store your first snapshot.
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4 font-medium">Symbol</th>
                  <th className="py-3 pr-4 font-medium">Expiry</th>
                  <th className="py-3 pr-4 font-medium">Spot</th>
                  <th className="py-3 pr-4 font-medium">Lot Size</th>
                  <th className="py-3 pr-4 font-medium">Records</th>
                  <th className="py-3 pr-4 font-medium">Snapshot Time</th>
                  <th className="py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {snapshots.map((snapshot) => (
                  <tr key={snapshot.id} className="hover:bg-slate-800/30">
                    <td className="py-3.5 pr-4 font-semibold text-white">
                      {snapshot.symbol}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-slate-300">
                      {snapshot.expiry}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-slate-200">
                      {snapshot.spotPrice.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-slate-300">
                      {snapshot.lotSize}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-emerald-300">
                      {snapshot.recordCount}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-300">
                      {formatReadableDateTime(snapshot.snapshotTime)}
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/dashboard/option-chain/${snapshot.id}`}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSnapshot(snapshot.id)}
                          disabled={deletingId === snapshot.id}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                        >
                          {deletingId === snapshot.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
