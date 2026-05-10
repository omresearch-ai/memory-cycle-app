// Phase C valuation engine.
//
// MU — three frameworks (each yields a PT in USD):
//   davidson_PE_FY30: PT = 10 × EPS_FY30 / 1.331  (3yr disc @ 10%)
//   melius_PE_FY28:   PT = 6.5 × EPS_FY28
//   hsbc_PB_NTM:      PT = 3.0 × avg(BVPS_FY27, BVPS_FY28)
//
// SK Hynix — three frameworks (each yields a PT in KRW):
//   ubs_PB_NTM:       PT = 3.14 × BVPS_FY26
//   bernstein_PE_FY26:PT = 14   × EPS_FY26
//   bottomsup_PE_FY27:PT = 12   × EPS_FY27
//
// Triangulated range per ticker: bear = min, base = median, bull = max.
// Scenarios shape EPS/BVPS upstream; this layer applies frameworks.

import type {
  PnLOutputs,
  TickerValuation,
  ValuationFramework,
  ValuationOutputs,
  ValuationRef,
  ValuationResult,
} from "@/lib/types";

function applyFramework(
  fw: ValuationFramework,
  pnl: PnLOutputs,
  ref: ValuationRef,
  pe?: import("@/lib/types").PEMultipliers,
): ValuationResult | null {
  const block = pnl.perMaker[ref.maker];
  if (!block) return null;
  let pt = 0;
  // Phase F: per-framework compression multiplier (default 1.0).
  let comp = 1;
  if (pe) {
    if (fw.framework === "davidson_PE_FY30") comp = pe.davidson;
    else if (fw.framework === "melius_PE_FY28") comp = pe.melius;
    else if (fw.framework === "hsbc_PB_NTM") comp = pe.hsbc;
    else if (fw.framework === "ubs_PB_NTM") comp = pe.ubs;
    else if (fw.framework === "bernstein_PE_FY26") comp = pe.bernstein;
    else if (fw.framework === "bottomsup_PE_FY27") comp = pe.bottomsup;
  }
  const m = fw.multiplier * comp;
  switch (fw.framework) {
    case "davidson_PE_FY30":   pt = (m * block.eps[2030]) / 1.331; break;
    case "melius_PE_FY28":     pt = m * block.eps[2028]; break;
    case "hsbc_PB_NTM":        pt = m * (block.bvpsByYear[2027] + block.bvpsByYear[2028]) / 2; break;
    case "ubs_PB_NTM":         pt = m * block.bvpsByYear[2026]; break;
    case "bernstein_PE_FY26":  pt = m * block.eps[2026]; break;
    case "bottomsup_PE_FY27":  pt = m * block.eps[2027]; break;
    default: return null;
  }
  return { framework: fw.framework, pt, ptUSD: 0 };
}

export function valuationModel(
  pnl: PnLOutputs,
  refs: ValuationRef[],
  krwPerUsd: number,
  peMultipliers?: import("@/lib/types").PEMultipliers,
): ValuationOutputs {
  const byTicker: Record<string, TickerValuation> = {};

  // Group refs by ticker (workbook stores one row per (ticker, framework)).
  // Extractor already grouped — refs is already ticker-level.
  for (const ref of refs) {
    const fxToUSD = ref.currency === "KRW" ? 1 / krwPerUsd : 1;
    const results: ValuationResult[] = [];
    for (const fw of ref.frameworks) {
      const r = applyFramework(fw, pnl, ref, peMultipliers);
      if (r) {
        r.ptUSD = r.pt * fxToUSD;
        results.push(r);
      }
    }

    // Triangulate: sort PTs in native currency, take min/median/max.
    const sorted = [...results].sort((a, b) => a.pt - b.pt);
    const range =
      sorted.length === 0
        ? { bear: 0, base: 0, bull: 0 }
        : {
            bear: sorted[0].pt,
            base: sorted[Math.floor(sorted.length / 2)].pt,
            bull: sorted[sorted.length - 1].pt,
          };
    const rangeUSD = {
      bear: range.bear * fxToUSD,
      base: range.base * fxToUSD,
      bull: range.bull * fxToUSD,
    };
    const currentPriceUSD = ref.currentPrice * fxToUSD;
    const upsideUSD = {
      bear: currentPriceUSD > 0 ? rangeUSD.bear / currentPriceUSD - 1 : 0,
      base: currentPriceUSD > 0 ? rangeUSD.base / currentPriceUSD - 1 : 0,
      bull: currentPriceUSD > 0 ? rangeUSD.bull / currentPriceUSD - 1 : 0,
    };

    byTicker[ref.ticker] = {
      ticker: ref.ticker,
      maker: ref.maker,
      currency: ref.currency,
      currentPrice: ref.currentPrice,
      results,
      range,
      rangeUSD,
      upsideUSD,
    };
  }

  return { byTicker };
}
