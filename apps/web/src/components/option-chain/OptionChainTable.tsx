import type {
  OptionChainRecord,
  OptionChainSnapshotDetail,
} from "@/types/option-chain.types";

interface StrikeGroupRow {
  strike: number;
  ce?: OptionChainRecord;
  pe?: OptionChainRecord;
}

interface OptionChainTableProps {
  snapshot: OptionChainSnapshotDetail;
}

export function findAtmStrike(
  strikes: number[],
  spotPrice: number,
): number | null {
  if (strikes.length === 0) {
    return null;
  }

  let atm = strikes[0];
  let bestDistance = Math.abs(atm - spotPrice);

  for (let i = 1; i < strikes.length; i++) {
    const distance = Math.abs(strikes[i] - spotPrice);
    if (distance < bestDistance) {
      atm = strikes[i];
      bestDistance = distance;
    }
  }

  return atm;
}

function groupByStrikeAscending(
  records: OptionChainRecord[],
): StrikeGroupRow[] {
  const byStrike = new Map<number, StrikeGroupRow>();

  for (const record of records) {
    const existing = byStrike.get(record.strike) ?? { strike: record.strike };
    if (record.type === "CE") {
      existing.ce = record;
    } else {
      existing.pe = record;
    }
    byStrike.set(record.strike, existing);
  }

  return Array.from(byStrike.values()).sort((a, b) => a.strike - b.strike);
}

function formatPrice(value: number | undefined): string {
  if (value === undefined) {
    return "—";
  }
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatOi(value: number | undefined): string {
  if (value === undefined) {
    return "—";
  }
  return value.toLocaleString("en-IN");
}

export function OptionChainTable({ snapshot }: OptionChainTableProps) {
  const rows = groupByStrikeAscending(snapshot.records);
  const atmStrike = findAtmStrike(
    rows.map((row) => row.strike),
    snapshot.spotPrice,
  );

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center">
        <p className="text-base font-medium text-slate-200">
          No option-chain records found in this snapshot.
        </p>
        <p className="mt-1.5 text-sm text-slate-500">
          Upload a non-empty CSV file to inspect strike-level CE and PE quotes.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Option Chain Matrix
          </h2>
          <p className="text-xs text-slate-400">
            Grouped by strike in ascending order · ATM strike highlighted
            nearest to spot ({snapshot.spotPrice.toLocaleString("en-IN")})
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            CE (Calls)
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            PE (Puts)
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-amber-200">
            ATM Strike
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-right text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/70 text-xs font-semibold uppercase tracking-wider">
              <th className="px-4 py-3.5 text-left text-slate-200">Strike</th>
              <th className="bg-emerald-500/5 px-3 py-3.5 text-emerald-300">
                CE LTP
              </th>
              <th className="bg-emerald-500/5 px-3 py-3.5 text-emerald-300/80">
                CE Bid
              </th>
              <th className="bg-emerald-500/5 px-3 py-3.5 text-emerald-300/80">
                CE Ask
              </th>
              <th className="border-r border-slate-800 bg-emerald-500/5 px-3 py-3.5 text-emerald-300/80">
                CE OI
              </th>
              <th className="bg-rose-500/5 px-3 py-3.5 text-rose-300">
                PE LTP
              </th>
              <th className="bg-rose-500/5 px-3 py-3.5 text-rose-300/80">
                PE Bid
              </th>
              <th className="bg-rose-500/5 px-3 py-3.5 text-rose-300/80">
                PE Ask
              </th>
              <th className="bg-rose-500/5 px-4 py-3.5 text-rose-300/80">
                PE OI
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono text-xs sm:text-sm">
            {rows.map((row) => {
              const isAtm = atmStrike === row.strike;
              const isCeItm = row.strike < snapshot.spotPrice;
              const isPeItm = row.strike > snapshot.spotPrice;

              return (
                <tr
                  key={row.strike}
                  className={
                    isAtm
                      ? "bg-amber-400/10 ring-1 ring-inset ring-amber-400/40"
                      : "transition-colors hover:bg-slate-800/35"
                  }
                >
                  <td className="px-4 py-3 text-left font-semibold text-white">
                    <div className="flex items-center gap-2">
                      <span>{row.strike.toLocaleString("en-IN")}</span>
                      {isAtm ? (
                        <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wide text-amber-200">
                          ATM
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td
                    className={`px-3 py-3 font-semibold text-emerald-300 ${
                      isCeItm && !isAtm ? "bg-emerald-500/[0.06]" : "bg-emerald-500/[0.02]"
                    }`}
                  >
                    {formatPrice(row.ce?.ltp)}
                  </td>
                  <td
                    className={`px-3 py-3 text-slate-300 ${
                      isCeItm && !isAtm ? "bg-emerald-500/[0.06]" : "bg-emerald-500/[0.02]"
                    }`}
                  >
                    {formatPrice(row.ce?.bid)}
                  </td>
                  <td
                    className={`px-3 py-3 text-slate-300 ${
                      isCeItm && !isAtm ? "bg-emerald-500/[0.06]" : "bg-emerald-500/[0.02]"
                    }`}
                  >
                    {formatPrice(row.ce?.ask)}
                  </td>
                  <td
                    className={`border-r border-slate-800 px-3 py-3 text-slate-400 ${
                      isCeItm && !isAtm ? "bg-emerald-500/[0.06]" : "bg-emerald-500/[0.02]"
                    }`}
                  >
                    {formatOi(row.ce?.oi)}
                  </td>

                  <td
                    className={`px-3 py-3 font-semibold text-rose-300 ${
                      isPeItm && !isAtm ? "bg-rose-500/[0.06]" : "bg-rose-500/[0.02]"
                    }`}
                  >
                    {formatPrice(row.pe?.ltp)}
                  </td>
                  <td
                    className={`px-3 py-3 text-slate-300 ${
                      isPeItm && !isAtm ? "bg-rose-500/[0.06]" : "bg-rose-500/[0.02]"
                    }`}
                  >
                    {formatPrice(row.pe?.bid)}
                  </td>
                  <td
                    className={`px-3 py-3 text-slate-300 ${
                      isPeItm && !isAtm ? "bg-rose-500/[0.06]" : "bg-rose-500/[0.02]"
                    }`}
                  >
                    {formatPrice(row.pe?.ask)}
                  </td>
                  <td
                    className={`px-4 py-3 text-slate-400 ${
                      isPeItm && !isAtm ? "bg-rose-500/[0.06]" : "bg-rose-500/[0.02]"
                    }`}
                  >
                    {formatOi(row.pe?.oi)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
