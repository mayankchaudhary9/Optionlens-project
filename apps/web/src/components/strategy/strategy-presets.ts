import { findAtmStrike } from "@/components/option-chain/OptionChainTable";
import type { OptionChainSnapshotDetail } from "@/types/option-chain.types";
import type { StrategyLegInput } from "@/types/strategy.types";

export type StrategyPresetId =
  | "long-straddle"
  | "bull-call-spread"
  | "iron-condor";

export interface PresetResult {
  name: string;
  legs: StrategyLegInput[];
  error?: string;
}

function sortedStrikesForType(
  snapshot: OptionChainSnapshotDetail,
  optionType: "CE" | "PE",
): number[] {
  return snapshot.records
    .filter((record) => record.type === optionType)
    .map((record) => record.strike)
    .sort((a, b) => a - b);
}

export function buildPresetLegs(
  preset: StrategyPresetId,
  snapshot: OptionChainSnapshotDetail,
): PresetResult {
  const ceStrikes = sortedStrikesForType(snapshot, "CE");
  const peStrikes = sortedStrikesForType(snapshot, "PE");
  const commonStrikes = ceStrikes.filter((strike) => peStrikes.includes(strike));
  const atmCommon = findAtmStrike(commonStrikes, snapshot.spotPrice);
  const atmCe = findAtmStrike(ceStrikes, snapshot.spotPrice);

  if (preset === "long-straddle") {
    if (atmCommon !== null) {
      return {
        name: "Long Straddle",
        legs: [
          { position: "BUY", optionType: "CE", strike: atmCommon, lots: 1 },
          { position: "BUY", optionType: "PE", strike: atmCommon, lots: 1 },
        ],
      };
    }

    const atmPe = findAtmStrike(peStrikes, snapshot.spotPrice);
    if (atmCe !== null && atmPe !== null) {
      return {
        name: "Long Straddle",
        legs: [
          { position: "BUY", optionType: "CE", strike: atmCe, lots: 1 },
          { position: "BUY", optionType: "PE", strike: atmPe, lots: 1 },
        ],
      };
    }

    return {
      name: "Long Straddle",
      legs: [],
      error: "Selected snapshot needs both CE and PE strikes for a Long Straddle.",
    };
  }

  if (preset === "bull-call-spread") {
    if (ceStrikes.length < 2) {
      return {
        name: "Bull Call Spread",
        legs: [],
        error: "Bull Call Spread requires at least 2 CE strikes in the option chain.",
      };
    }

    const atmIdx = atmCe !== null ? ceStrikes.indexOf(atmCe) : 0;
    const lowerIdx =
      atmIdx >= 0 && atmIdx < ceStrikes.length - 1
        ? atmIdx
        : ceStrikes.length - 2;
    const higherIdx = lowerIdx + 1;

    return {
      name: "Bull Call Spread",
      legs: [
        { position: "BUY", optionType: "CE", strike: ceStrikes[lowerIdx], lots: 1 },
        { position: "SELL", optionType: "CE", strike: ceStrikes[higherIdx], lots: 1 },
      ],
    };
  }

  // Iron Condor:
  // 1. BUY lower-strike PE
  // 2. SELL higher-strike PE
  // 3. SELL lower-strike CE
  // 4. BUY higher-strike CE
  if (peStrikes.length < 2 || ceStrikes.length < 2) {
    return {
      name: "Iron Condor",
      legs: [],
      error:
        "Iron Condor requires at least 2 PE strikes and 2 CE strikes in the option chain.",
    };
  }

  const peBelowOrAtm = peStrikes.filter((s) => s <= snapshot.spotPrice);
  const pePair =
    peBelowOrAtm.length >= 2
      ? [peBelowOrAtm[peBelowOrAtm.length - 2], peBelowOrAtm[peBelowOrAtm.length - 1]]
      : [peStrikes[0], peStrikes[1]];

  const ceAboveOrAtm = ceStrikes.filter((s) => s >= snapshot.spotPrice);
  const cePair =
    ceAboveOrAtm.length >= 2
      ? [ceAboveOrAtm[0], ceAboveOrAtm[1]]
      : [ceStrikes[ceStrikes.length - 2], ceStrikes[ceStrikes.length - 1]];

  return {
    name: "Iron Condor",
    legs: [
      { position: "BUY", optionType: "PE", strike: pePair[0], lots: 1 },
      { position: "SELL", optionType: "PE", strike: pePair[1], lots: 1 },
      { position: "SELL", optionType: "CE", strike: cePair[0], lots: 1 },
      { position: "BUY", optionType: "CE", strike: cePair[1], lots: 1 },
    ],
  };
}
