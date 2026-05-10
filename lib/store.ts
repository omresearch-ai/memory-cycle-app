// Zustand store. Holds the active scenario and any user overrides on top of
// DEFAULT_INPUTS. Components consume via useAppStore selectors; useOutputs
// derives ModelOutputs from current store state.

"use client";

import { create } from "zustand";
import { DEFAULT_INPUTS } from "@/data/defaults";
import type {
  HBMGen,
  ModelInputs,
  ModelOutputs,
  Product,
  ScenarioId,
  Year,
} from "@/lib/types";
import { runModel } from "@/lib/model";
import { YEARS } from "@/data/constants";

// Override knobs that the UI can twist on top of DEFAULT_INPUTS. Each is
// applied multiplicatively (1.0 = no override) before the scenario preset
// transforms run. This lets the user stack mix tweaks (e.g., MU HBM share
// uplift) on top of bull/base/bear.
export interface UIOverrides {
  // Multiplicative scaler on every (product, year) ASP.
  aspMultiplierByProduct: Record<Product, number>;
  // Multiplicative scaler on Micron's HBM family wafer-mix (across all years).
  muHbmMixMultiplier: number;
}

const DEFAULT_OVERRIDES: UIOverrides = {
  aspMultiplierByProduct: {
    DRAM_ex_HBM: 1,
    HBM3: 1,
    HBM3E: 1,
    HBM4: 1,
    HBM4E: 1,
    HBM5: 1,
    NAND: 1,
  },
  muHbmMixMultiplier: 1,
};

interface AppState {
  scenario: ScenarioId;
  overrides: UIOverrides;
  setScenario: (s: ScenarioId) => void;
  setAspMultiplier: (product: Product, mult: number) => void;
  setMuHbmMixMultiplier: (mult: number) => void;
  resetOverrides: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  scenario: "base-consensus",
  overrides: DEFAULT_OVERRIDES,
  setScenario: (scenario) => set({ scenario }),
  setAspMultiplier: (product, mult) =>
    set((s) => ({
      overrides: {
        ...s.overrides,
        aspMultiplierByProduct: {
          ...s.overrides.aspMultiplierByProduct,
          [product]: mult,
        },
      },
    })),
  setMuHbmMixMultiplier: (mult) =>
    set((s) => ({ overrides: { ...s.overrides, muHbmMixMultiplier: mult } })),
  resetOverrides: () => set({ overrides: DEFAULT_OVERRIDES }),
}));

// Build a ModelInputs with current scenario + overrides applied.
export function buildInputs(
  scenario: ScenarioId,
  overrides: UIOverrides,
): ModelInputs {
  const aspPath = { ...DEFAULT_INPUTS.pnl.aspPath };
  for (const p of Object.keys(aspPath) as Product[]) {
    const mult = overrides.aspMultiplierByProduct[p];
    if (mult === 1) continue;
    const next = {} as Record<Year, number>;
    for (const y of YEARS) next[y] = (DEFAULT_INPUTS.pnl.aspPath[p][y] ?? 0) * mult;
    aspPath[p] = next;
  }

  const waferMix = { ...DEFAULT_INPUTS.supply.waferMix };
  if (overrides.muHbmMixMultiplier !== 1) {
    const muMix = { ...DEFAULT_INPUTS.supply.waferMix.Micron };
    for (const y of YEARS) {
      const orig = DEFAULT_INPUTS.supply.waferMix.Micron[y];
      const newHbm = Math.min(0.95, orig.HBM * overrides.muHbmMixMultiplier);
      // Rebalance HBM delta against DRAM_ex_HBM (preserve NAND).
      const delta = newHbm - orig.HBM;
      const newDram = Math.max(0.0, orig.DRAM_ex_HBM - delta);
      // Renormalize so it sums to 1.0 (handles the floor case).
      const sum = newDram + newHbm + orig.NAND;
      muMix[y] = {
        DRAM_ex_HBM: newDram / sum,
        HBM: newHbm / sum,
        NAND: orig.NAND / sum,
      };
    }
    waferMix.Micron = muMix;
  }

  return {
    ...DEFAULT_INPUTS,
    scenario,
    supply: { ...DEFAULT_INPUTS.supply, waferMix },
    pnl: { ...DEFAULT_INPUTS.pnl, aspPath },
  };
}

export function useOutputs(): ModelOutputs {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  return runModel(buildInputs(scenario, overrides));
}

export function useScenario(): ScenarioId {
  return useAppStore((s) => s.scenario);
}
