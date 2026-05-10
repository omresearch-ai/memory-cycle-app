// Phase O3 — Quarterly Cadence Simulator. Pre-print model output vs
// consensus estimates. Allows tracking surprise potential per quarter.

import { runModel } from "@/lib/model";
import { buildInputs, type UIOverrides } from "@/lib/store";
import type { ScenarioId } from "@/lib/types";

export interface ConsensusEstimate {
  ticker: "MU" | "SK_Hynix";
  quarter: string;
  rev: { value: number; currency: "USD_M" | "KRW_B" };
  gm: number;
  eps: { value: number; currency: "USD" | "KRW" };
  source: string;
}

// Pre-populated from build-prompt analyst data; future iteration replaces
// with workbook 'Consensus_Estimates' sheet.
export const CONSENSUS_ESTIMATES: ConsensusEstimate[] = [
  {
    ticker: "MU", quarter: "3Q FY26",
    rev: { value: 26000, currency: "USD_M" }, gm: 0.76,
    eps: { value: 13.50, currency: "USD" },
    source: "Bloomberg consensus (Apr 2026)",
  },
  {
    ticker: "MU", quarter: "4Q FY26",
    rev: { value: 28500, currency: "USD_M" }, gm: 0.78,
    eps: { value: 15.20, currency: "USD" },
    source: "Bloomberg consensus (Apr 2026)",
  },
  {
    ticker: "MU", quarter: "1Q FY27",
    rev: { value: 30000, currency: "USD_M" }, gm: 0.79,
    eps: { value: 16.00, currency: "USD" },
    source: "Bloomberg consensus (Apr 2026)",
  },
  {
    ticker: "SK_Hynix", quarter: "2Q26",
    rev: { value: 30000, currency: "KRW_B" }, gm: 0.83,
    eps: { value: 22500, currency: "KRW" },
    source: "Bernstein 1Q26 follow-up",
  },
  {
    ticker: "SK_Hynix", quarter: "3Q26",
    rev: { value: 32000, currency: "KRW_B" }, gm: 0.84,
    eps: { value: 24000, currency: "KRW" },
    source: "Bernstein consensus",
  },
  {
    ticker: "SK_Hynix", quarter: "4Q26",
    rev: { value: 33500, currency: "KRW_B" }, gm: 0.84,
    eps: { value: 25000, currency: "KRW" },
    source: "Bernstein consensus",
  },
];

export interface CadenceRow {
  metric: string;
  modelValue: number;
  modelDisplay: string;
  consValue: number;
  consDisplay: string;
  deltaPct: number; // (model - cons) / cons
  direction: "upside" | "downside" | "flat";
}

// For a given quarter (e.g., "3Q FY26"), produce model-vs-consensus rows.
// Quarter mapping: 1Q FY26 = first calendar quarter of FY (Sep-Nov for MU,
// Jan-Mar for SK Hynix). Approximate as "year is the relevant 12-month
// window"; we map quarter to fraction of FY26 P&L (each quarter = 0.25).
export function cadenceRows(
  scenario: ScenarioId,
  overrides: UIOverrides,
  ticker: "MU" | "SK_Hynix",
  quarter: string,
): CadenceRow[] {
  const out = runModel(buildInputs(scenario, overrides));
  const cons = CONSENSUS_ESTIMATES.find(
    (c) => c.ticker === ticker && c.quarter === quarter,
  );
  if (!cons) return [];

  // Model is annual; we approximate the quarter as 1/4 of the relevant FY.
  // For MU, FY26 → quarters 3Q FY26 / 4Q FY26 / 1Q FY27 → use FY26 / FY27
  //   data (later quarters lean closer to FY27).
  // For SK Hynix, FY = calendar year; map 2Q26-4Q26 to FY26 quarter slices.
  const fy: 2026 | 2027 = quarter.includes("FY27") || quarter.includes("1Q FY27") ? 2027 : 2026;
  const mYear = fy as 2026 | 2027;
  const block = out.pnl.perMaker[ticker === "MU" ? "Micron" : "SK_Hynix"];
  const annRev = block.revenueTotal[mYear];
  const annOp = block.operatingProfit[mYear];
  const annNi = block.netIncome[mYear];
  const annEps = block.eps[mYear];
  const annGm = block.weightedGM[mYear];

  // Quarterly approximation: 25% of FY values.
  const qtrRev = annRev / 4;
  const qtrOp = annOp / 4;
  const qtrNi = annNi / 4;
  const qtrEps = annEps / 4;

  // Reconcile units. Cons.rev is in USD_M for MU or KRW_B for SK.
  const consRevNative = cons.rev.value;
  const modelRevNative = ticker === "MU" ? qtrRev : qtrRev / 1000; // KRW M → KRW B

  const consEpsNative = cons.eps.value;
  const modelEpsNative = qtrEps;

  function makeRow(
    metric: string,
    model: number,
    cons: number,
    fmt: (n: number) => string,
  ): CadenceRow {
    const d = cons === 0 ? 0 : (model - cons) / cons;
    return {
      metric,
      modelValue: model,
      modelDisplay: fmt(model),
      consValue: cons,
      consDisplay: fmt(cons),
      deltaPct: d,
      direction: Math.abs(d) < 0.01 ? "flat" : d > 0 ? "upside" : "downside",
    };
  }

  const usd = (n: number) => `$${(n / 1000).toFixed(1)}B`;
  const krwB = (n: number) => `KRW${n.toFixed(0)}B`;
  const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
  const eps = (n: number) => ticker === "MU" ? `$${n.toFixed(2)}` : `KRW${n.toFixed(0)}`;
  const op = (n: number) => ticker === "MU" ? `$${(n / 1000).toFixed(1)}B` : `KRW${(n / 1000).toFixed(0)}B`;

  return [
    makeRow("Revenue", modelRevNative, consRevNative, ticker === "MU" ? usd : krwB),
    makeRow("GM%", annGm, cons.gm, pct),
    makeRow("OP", ticker === "MU" ? qtrOp : qtrOp / 1000, ticker === "MU" ? cons.rev.value * cons.gm * 0.9 : cons.rev.value * cons.gm * 0.85, op),
    makeRow("EPS", modelEpsNative, consEpsNative, eps),
  ];
}

export function listQuartersForTicker(ticker: "MU" | "SK_Hynix"): string[] {
  return CONSENSUS_ESTIMATES.filter((c) => c.ticker === ticker).map((c) => c.quarter);
}
