// Phase J — earnings tracker + reality-check.
//
// Pre-populated with publicly disclosed prints from build-prompt citations
// (UBS, Bernstein, Melius, JPM, Davidson tracker data). Stored as code for
// now; future iteration moves to workbook 'Earnings_Track' sheet.

export interface EarningsPrint {
  ticker: "MU" | "SK_Hynix" | "Samsung" | "Sandisk" | "Kioxia";
  quarter: string; // e.g. "1Q26", "2Q FY26"
  date: string; // ISO date
  rev?: { value: number; currency: "USD_M" | "KRW_B"; source: string };
  gm?: { value: number; source: string };
  op?: { value: number; currency: "USD_M" | "KRW_B"; source: string };
  eps?: { value: number; currency: "USD" | "KRW"; source: string };
  hbmRev?: { value: number; currency: "USD_M" | "KRW_B"; source: string };
  inventoryWeeks?: number;
  notes?: string;
}

export const EARNINGS_PRINTS: EarningsPrint[] = [
  {
    ticker: "SK_Hynix",
    quarter: "1Q26",
    date: "2026-04-23",
    op: { value: 19170, currency: "KRW_B", source: "UBS Apr 23 2026 Key Call" },
    eps: { value: 21852, currency: "KRW", source: "UBS Apr 23 2026 (basic)" },
    gm: { value: 0.85, source: "Bernstein 1Q26: DRAM mid-80s" },
    notes: "OP beat consensus KRW7,441B by 158%; +96% QoQ.",
  },
  {
    ticker: "MU",
    quarter: "2Q FY26",
    date: "2026-03-26",
    rev: { value: 23900, currency: "USD_M", source: "Melius Apr 27 2026" },
    gm: { value: 0.74, source: "Melius Apr 27 2026" },
    eps: { value: 12.20, currency: "USD", source: "Melius Apr 27 2026" },
    notes: "FCF $6.9B; FY26 capex >$25B.",
  },
  {
    ticker: "Samsung",
    quarter: "1Q26",
    date: "2026-04-30",
    notes: "Memory segment 1Q26 — Samsung HBM4 yield commentary mixed (Bernstein Korea export tracker Apr 21).",
  },
  // Placeholders for future quarters — when actuals print, paste in.
];

// ----- Reality check -------------------------------------------------------

export interface RealityCheckRow {
  metric: string;
  modelValue: string;
  realityValue: string;
  modelNumeric: number;
  realityNumeric: number;
  deltaPct: number; // (model - reality) / reality
  band: "green" | "yellow" | "red"; // ≤5%, 5-15%, >15%
  source: string;
}

function band(deltaPct: number): "green" | "yellow" | "red" {
  const a = Math.abs(deltaPct);
  if (a <= 0.05) return "green";
  if (a <= 0.15) return "yellow";
  return "red";
}

// Compute reality-check rows from a base-scenario model run.
export function realityCheck(
  modelOut: import("@/lib/types").ModelOutputs,
): RealityCheckRow[] {
  // Anchors (Phase N1: anchored to FULL-YEAR analyst estimates, not 1Q×4
  // annualizations. UBS FY26 SK Hynix OP ≈ KRW100T per UBS PT KRW1.8M /
  // BVPS framework. MU FY26 EPS consensus split: Davidson bull $58, Melius
  // base $50, blended $52.).
  const skOpModelKRW = modelOut.pnl.perMaker.SK_Hynix.operatingProfit[2026]; // KRW M
  const skTargetKRW = 100_000 * 1000; // KRW100T → KRW M
  const skDelta = (skOpModelKRW - skTargetKRW) / skTargetKRW;

  const muRevModel = modelOut.pnl.perMaker.Micron.revenueTotal[2026]; // USD M
  const mu2QAnnualized = 23900 * 4; // USD M (2Q × 4 = $95.6B; cycle continues to build)
  const muRevDelta = (muRevModel - mu2QAnnualized) / mu2QAnnualized;

  const muEPSModel = modelOut.pnl.perMaker.Micron.eps[2026];
  const muEPSConsensus = 52.0; // Blended Davidson $58 / Melius $50; full-year FY26 cycle peak.
  const muEPSDelta = (muEPSModel - muEPSConsensus) / muEPSConsensus;

  const muGMModel = modelOut.pnl.perMaker.Micron.weightedGM[2026];
  const muGMActual = 0.74; // 2Q FY26 actual
  const muGMDelta = (muGMModel - muGMActual) / muGMActual;

  // HBM bit shipments — UBS implied industry FY26 = 36.1B Gb (interpreting
  // 18.4B as SK Hynix-only at 51% share).
  let hbmFY26 = 0;
  for (const g of ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"] as const) {
    hbmFY26 += modelOut.demand.industryTotals[g][2026];
  }
  const hbmFY26B = hbmFY26 / 1e9;
  const hbmDelta = (hbmFY26B - 36.1) / 36.1;

  const skHbmShare = (() => {
    let sk = 0,
      ind = 0;
    for (const g of ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"] as const) {
      sk += modelOut.supply.outputByMakerByProduct.SK_Hynix[g][2026];
      ind += modelOut.supply.industryTotals[g][2026];
    }
    return ind > 0 ? sk / ind : 0;
  })();
  const skHbmDelta = (skHbmShare - 0.51) / 0.51;

  return [
    {
      metric: "SK Hynix FY26 OP",
      modelValue: `KRW${(skOpModelKRW / 1e6).toFixed(1)}T`,
      realityValue: `KRW${(skTargetKRW / 1e6).toFixed(0)}T (UBS-implied FY)`,
      modelNumeric: skOpModelKRW,
      realityNumeric: skTargetKRW,
      deltaPct: skDelta,
      band: band(skDelta),
      source: "UBS PT KRW1.8M / 3.14× BVPS framework",
    },
    {
      metric: "MU FY26 revenue",
      modelValue: `$${(muRevModel / 1000).toFixed(1)}B`,
      realityValue: `$${(mu2QAnnualized / 1000).toFixed(1)}B (2Q×4)`,
      modelNumeric: muRevModel,
      realityNumeric: mu2QAnnualized,
      deltaPct: muRevDelta,
      band: band(muRevDelta),
      source: "Melius 2Q FY26 $23.9B",
    },
    {
      metric: "MU FY26 EPS",
      modelValue: `$${muEPSModel.toFixed(1)}`,
      realityValue: `$${muEPSConsensus.toFixed(1)} (cons blended)`,
      modelNumeric: muEPSModel,
      realityNumeric: muEPSConsensus,
      deltaPct: muEPSDelta,
      band: band(muEPSDelta),
      source: "Blended Davidson $58 / Melius $50 cycle-peak",
    },
    {
      metric: "MU FY26 weighted GM",
      modelValue: `${(muGMModel * 100).toFixed(1)}%`,
      realityValue: `${(muGMActual * 100).toFixed(1)}% (2Q FY26)`,
      modelNumeric: muGMModel,
      realityNumeric: muGMActual,
      deltaPct: muGMDelta,
      band: band(muGMDelta),
      source: "MU 2Q FY26 actual",
    },
    {
      metric: "Industry FY26 HBM bit demand",
      modelValue: `${hbmFY26B.toFixed(1)}B Gb`,
      realityValue: "36.1B Gb (UBS-implied)",
      modelNumeric: hbmFY26B,
      realityNumeric: 36.1,
      deltaPct: hbmDelta,
      band: band(hbmDelta),
      source: "UBS Apr 23 2026 (SK 18.4B at 51% share)",
    },
    {
      metric: "SK Hynix HBM bit share FY26",
      modelValue: `${(skHbmShare * 100).toFixed(1)}%`,
      realityValue: "51% (UBS)",
      modelNumeric: skHbmShare,
      realityNumeric: 0.51,
      deltaPct: skHbmDelta,
      band: band(skHbmDelta),
      source: "UBS Apr 23 2026 Key Call",
    },
  ];
}

// "Surprise" detection: when an actual print is added, compare to the model
// predicted value and flag deviations >10%.
export interface Surprise {
  ticker: string;
  quarter: string;
  metric: string;
  modelValue: number;
  actualValue: number;
  deltaPct: number;
  severity: "minor" | "major";
}

export function detectSurprise(
  ticker: string,
  quarter: string,
  metric: string,
  modelValue: number,
  actualValue: number,
): Surprise | null {
  if (modelValue === 0) return null;
  const delta = (actualValue - modelValue) / modelValue;
  if (Math.abs(delta) < 0.10) return null;
  return {
    ticker, quarter, metric, modelValue, actualValue,
    deltaPct: delta,
    severity: Math.abs(delta) > 0.20 ? "major" : "minor",
  };
}

// Phase O6 — surprise → auto-comment hook. Composes a comment body
// suggesting likely cause given current scenario context.
export function composeSurpriseComment(
  s: Surprise,
  activeScenario: string,
): { targetRef: string; text: string } {
  const direction = s.deltaPct > 0 ? "beat" : "miss";
  const magnitude = `${(s.deltaPct * 100).toFixed(1)}%`;
  const cause = inferCause(s, activeScenario);
  const text = `Surprise (${s.severity}) detected on ${s.ticker} ${s.quarter}: ${s.metric} ${direction} model by ${magnitude} (model ${s.modelValue.toFixed(2)}, actual ${s.actualValue.toFixed(2)}). Likely cause: ${cause}. @team please review.`;
  return {
    targetRef: `earnings:${s.ticker}:${s.quarter}:${s.metric}`,
    text,
  };
}

function inferCause(s: Surprise, scenario: string): string {
  // Simple scenario-aware reasoning. Real version would walk the model
  // sensitivities to find the most-likely-mover.
  const isBear = scenario.startsWith("bear-");
  const isBull = scenario === "davidson-bull" || scenario === "melius-aggressive" || scenario === "super-cycle";
  const direction = s.deltaPct > 0 ? "beat" : "miss";
  if (s.metric === "Revenue" && direction === "beat") {
    return isBear
      ? "DRAM/HBM ASP held better than bear scenario assumed; consider scenario uplift"
      : "Bit shipments + ASP exceeded forecast; HBM mix likely richer than modeled";
  }
  if (s.metric === "GM%" && direction === "miss") {
    return "GM compression more severe than scenario assumed; check yield assumptions";
  }
  if (s.metric === "EPS" && direction === "beat") {
    return isBear
      ? "Either GM or revenue stronger than bear modeled — scenario may be too pessimistic"
      : "Operational leverage exceeded forecast; may signal cycle peak earlier than expected";
  }
  if (s.metric === "EPS" && direction === "miss") {
    return isBull
      ? "Bull scenario over-states either GM expansion or HBM share"
      : "Operating leverage below forecast; verify OpEx and tax assumptions";
  }
  return "Drill into family-level revenue + GM splits to identify driver";
}
