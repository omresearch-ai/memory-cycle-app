// Phase C balance engine — tightness per product per year.
//
// Two metrics:
//   rawTightness = demand / supply per product
//   bitEffectiveHBMTightness = (demand × bit-trade-ratio) / supply per HBM gen
//
// HBM family-level tightness is computed in callers when needed; per-gen
// is the canonical resolution because ASP differs by gen.

import {
  HBM_GENS,
  PRODUCTS,
  YEARS,
  type ByYear,
  type HBMGen,
  type Product,
} from "@/data/constants";
import type {
  BalanceOutputs,
  DemandInputs,
  DemandOutputs,
  SupplyOutputs,
} from "@/lib/types";

function emptyByYear(): ByYear<number> {
  const o = {} as ByYear<number>;
  for (const y of YEARS) o[y] = 0;
  return o;
}

export function balanceModel(
  supply: SupplyOutputs,
  demand: DemandOutputs,
  demandInputs: DemandInputs,
): BalanceOutputs {
  const rawTightness = {} as Record<Product, ByYear<number>>;
  for (const p of PRODUCTS) {
    rawTightness[p] = emptyByYear();
    for (const y of YEARS) {
      const s = supply.industryTotals[p][y];
      const d = demand.industryTotals[p][y];
      // For HBM3 (zero supply industry-wide post-FY26) tightness is
      // technically infinite. Cap at 10 to avoid divide-by-zero noise; the
      // operationally meaningful read is "HBM3 sourced from HBM3E pool".
      rawTightness[p][y] = s > 0 ? d / s : d > 0 ? 10 : 0;
    }
  }

  const bitEffectiveHBMTightness = {} as Record<HBMGen, ByYear<number>>;
  for (const g of HBM_GENS) {
    bitEffectiveHBMTightness[g] = emptyByYear();
    for (const y of YEARS) {
      const s = supply.industryTotals[g][y];
      const dEff = demand.bitEffectiveHBMByGen[g][y];
      bitEffectiveHBMTightness[g][y] = s > 0 ? dEff / s : dEff > 0 ? 10 : 0;
    }
  }

  return { rawTightness, bitEffectiveHBMTightness };
}
