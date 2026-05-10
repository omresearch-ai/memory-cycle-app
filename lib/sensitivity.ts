// Bivariate sensitivity grid: HBM ASP multiplier × MU HBM share multiplier
// → MU FY30 Davidson PT.
//
// Each cell runs the full model with the two knobs applied as overrides on
// top of the active scenario. Returns a grid of PTs that can be heatmapped.

import { runModel } from "@/lib/model";
import type { ModelInputs, Product, ScenarioId } from "@/lib/types";
import { buildInputs } from "@/lib/store";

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
): SensitivityCell[][] {
  const grid: SensitivityCell[][] = [];
  for (const aspMult of aspRange) {
    const row: SensitivityCell[] = [];
    for (const muHbmMult of shareRange) {
      const overrides = {
        aspMultiplierByProduct: {
          DRAM_ex_HBM: 1,
          HBM3: aspMult,
          HBM3E: aspMult,
          HBM4: aspMult,
          HBM4E: aspMult,
          HBM5: aspMult,
          NAND: 1,
        } as Record<Product, number>,
        muHbmMixMultiplier: muHbmMult,
      };
      const inputs = buildInputs(scenario, overrides);
      const pt = muDavidsonPT(inputs);
      row.push({ aspMult, muHbmMult, pt });
    }
    grid.push(row);
  }
  return grid;
}

// Color helper: green at high upside, red at downside, neutral around current $130.
export function ptColorClass(pt: number, current: number): string {
  const ratio = pt / current;
  if (ratio < 1.0) return "bg-red-100/80 text-red-900";
  if (ratio < 2.0) return "bg-amber-50 text-amber-900";
  if (ratio < 4.0) return "bg-emerald-50 text-emerald-900";
  if (ratio < 7.0) return "bg-emerald-100 text-emerald-900";
  return "bg-emerald-200 text-emerald-950";
}

export { HBM_PRODUCTS };
