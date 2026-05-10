// Bivariate sensitivity grid: HBM ASP multiplier × MU HBM share multiplier
// → MU FY30 Davidson PT.
//
// Each cell runs the full model with the two knobs applied as overrides on
// top of the active scenario AND any active side-rail overrides (E.2). The
// per-cell ASP multiplier MULTIPLIES into the side-rail's hbmAspHaircut, so
// dialing both stacks compoundingly.

import { runModel } from "@/lib/model";
import type { ModelInputs, Product, ScenarioId } from "@/lib/types";
import { buildInputs, type UIOverrides } from "@/lib/store";

export interface SensitivityCell {
  aspMult: number;
  muHbmMult: number;
  pt: number;
}

const HBM_PRODUCTS: Product[] = ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"];

export function muDavidsonPT(inputs: ModelInputs): number {
  const o = runModel(inputs);
  const tv = o.valuation.byTicker.MU;
  if (!tv) return 0;
  const r = tv.results.find((x) => x.framework === "davidson_PE_FY30");
  return r?.pt ?? 0;
}

export function buildSensitivityGrid(
  scenario: ScenarioId,
  aspRange: number[],   // multipliers (e.g., 0.6, 0.8, 1.0, 1.2, 1.4, 1.6)
  shareRange: number[], // MU HBM mix multipliers
  baseOverrides?: UIOverrides, // optional side-rail state to stack onto
): SensitivityCell[][] {
  const grid: SensitivityCell[][] = [];
  for (const aspMult of aspRange) {
    const row: SensitivityCell[] = [];
    for (const muHbmMult of shareRange) {
      const overrides: UIOverrides = {
        aspMultiplierByProduct: {
          DRAM_ex_HBM: baseOverrides?.aspMultiplierByProduct.DRAM_ex_HBM ?? 1,
          HBM3:  (baseOverrides?.aspMultiplierByProduct.HBM3  ?? 1) * aspMult,
          HBM3E: (baseOverrides?.aspMultiplierByProduct.HBM3E ?? 1) * aspMult,
          HBM4:  (baseOverrides?.aspMultiplierByProduct.HBM4  ?? 1) * aspMult,
          HBM4E: (baseOverrides?.aspMultiplierByProduct.HBM4E ?? 1) * aspMult,
          HBM5:  (baseOverrides?.aspMultiplierByProduct.HBM5  ?? 1) * aspMult,
          NAND:  baseOverrides?.aspMultiplierByProduct.NAND ?? 1,
        },
        muHbmMixMultiplier: (baseOverrides?.muHbmMixMultiplier ?? 1) * muHbmMult,
        hbmAspHaircut: baseOverrides?.hbmAspHaircut ?? 1,
        dramAspHaircut: baseOverrides?.dramAspHaircut ?? 1,
        gmCompression: baseOverrides?.gmCompression ?? 0,
        fy27HbmUnitsUplift: baseOverrides?.fy27HbmUnitsUplift ?? 1,
      };
      const inputs = buildInputs(scenario, overrides);
      const pt = muDavidsonPT(inputs);
      row.push({ aspMult, muHbmMult, pt });
    }
    grid.push(row);
  }
  return grid;
}

// Color helper: green at high upside, red at downside, neutral around current spot price.
export function ptColorClass(pt: number, current: number): string {
  const ratio = pt / current;
  // Re-calibrated 2026-05-10: current MU $757 (was $130). Bull territory
  // is now ~1.7-2x, super-cycle ~2.5x.
  if (ratio < 1.0) return "bg-red-100/80 text-red-900";
  if (ratio < 1.4) return "bg-amber-50 text-amber-900";
  if (ratio < 2.0) return "bg-emerald-50 text-emerald-900";
  if (ratio < 2.5) return "bg-emerald-100 text-emerald-900";
  return "bg-emerald-200 text-emerald-950";
}

export { HBM_PRODUCTS };
