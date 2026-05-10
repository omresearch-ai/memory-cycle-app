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
//
// Phase E.2 added 4 sensitivity-panel sliders that stack on top of the
// per-product overrides — the UI exposes them as "haircut %" but they're
// stored as multipliers (1.0 = unchanged, 0.5 = -50%).
export interface UIOverrides {
  // Multiplicative scaler on every (product, year) ASP.
  aspMultiplierByProduct: Record<Product, number>;
  // Multiplicative scaler on Micron's HBM family wafer-mix (across all years).
  muHbmMixMultiplier: number;

  // Sensitivity side-rail (E.2):
  // HBM ASP haircut applied to ALL HBM gens, all years. 1.0 = 0%, 0.4 = -60%.
  hbmAspHaircut: number;
  // DRAM ex-HBM ASP haircut, all years. 1.0 = 0%, 0.3 = -70%.
  dramAspHaircut: number;
  // GM compression as additive pp delta (e.g., -0.20 = -20pp on every family
  // base). Applied uniformly across HBM/DRAM/NAND.
  gmCompression: number;
  // FY27 HBM industry units uplift — multiplier on every accelerator's
  // FY27 unitsByYear. 1.0 = 0%, 1.6 = +60%, 0.8 = -20%.
  fy27HbmUnitsUplift: number;
  // Phase F: per-framework PE compression sliders.
  peCompression?: import("@/lib/types").PEMultipliers;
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
  hbmAspHaircut: 1.0,
  dramAspHaircut: 1.0,
  gmCompression: 0,
  fy27HbmUnitsUplift: 1.0,
  peCompression: {
    davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1,
  },
};

// True when any sensitivity-panel slider is in a non-default state.
export function hasOverrides(o: UIOverrides): boolean {
  if (o.hbmAspHaircut !== 1) return true;
  if (o.dramAspHaircut !== 1) return true;
  if (o.gmCompression !== 0) return true;
  if (o.fy27HbmUnitsUplift !== 1) return true;
  if (o.muHbmMixMultiplier !== 1) return true;
  for (const p of Object.values(o.aspMultiplierByProduct)) {
    if (p !== 1) return true;
  }
  return false;
}

// Phase F: severity dial 0-200% per scenario; default 100%.
export type SeverityMap = Partial<Record<ScenarioId, number>>;

// Phase F: subjective probability per scenario (0-100). Used for EV PT.
export type ConfidenceMap = Partial<Record<ScenarioId, number>>;

const DEFAULT_CONFIDENCE: ConfidenceMap = {
  "davidson-bull": 12,
  "melius-aggressive": 8,
  "super-cycle": 5,
  "base-consensus": 30,
  "sell-side-median": 10,
  "bear-samsung-flood": 7,
  "bear-china-overcap": 7,
  "bear-ai-capex-pause": 7,
  "bear-cyclical-crash": 7,
  "bear-geopolitical": 7,
};

interface AppState {
  scenario: ScenarioId;
  overrides: UIOverrides;
  severity: SeverityMap;
  confidence: ConfidenceMap;
  setScenario: (s: ScenarioId) => void;
  setAspMultiplier: (product: Product, mult: number) => void;
  setMuHbmMixMultiplier: (mult: number) => void;
  setHbmAspHaircut: (mult: number) => void;
  setDramAspHaircut: (mult: number) => void;
  setGmCompression: (delta: number) => void;
  setFy27HbmUnitsUplift: (mult: number) => void;
  setSeverity: (s: ScenarioId, v: number) => void;
  setConfidence: (s: ScenarioId, v: number) => void;
  setPECompression: (key: keyof import("@/lib/types").PEMultipliers, v: number) => void;
  resetOverrides: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  scenario: "base-consensus",
  overrides: DEFAULT_OVERRIDES,
  severity: {},
  confidence: DEFAULT_CONFIDENCE,
  setScenario: (scenario) => set({ scenario }),
  setSeverity: (s, v) =>
    set((st) => ({ severity: { ...st.severity, [s]: v } })),
  setConfidence: (s, v) =>
    set((st) => ({ confidence: { ...st.confidence, [s]: v } })),
  setPECompression: (key, v) =>
    set((st) => ({
      overrides: {
        ...st.overrides,
        peCompression: {
          ...(st.overrides.peCompression ?? {
            davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1,
          }),
          [key]: v,
        },
      },
    })),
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
  setHbmAspHaircut: (mult) =>
    set((s) => ({ overrides: { ...s.overrides, hbmAspHaircut: mult } })),
  setDramAspHaircut: (mult) =>
    set((s) => ({ overrides: { ...s.overrides, dramAspHaircut: mult } })),
  setGmCompression: (delta) =>
    set((s) => ({ overrides: { ...s.overrides, gmCompression: delta } })),
  setFy27HbmUnitsUplift: (mult) =>
    set((s) => ({ overrides: { ...s.overrides, fy27HbmUnitsUplift: mult } })),
  resetOverrides: () => set({ overrides: DEFAULT_OVERRIDES }),
}));

// Build a ModelInputs with current scenario + overrides applied.
// Order of application matters — overrides are layered BEFORE the scenario
// transform so the scenario's own ASP multipliers stack multiplicatively
// on top of user dial-ins.
export function buildInputs(
  scenario: ScenarioId,
  overrides: UIOverrides,
): ModelInputs {
  // 1) Per-product ASP multiplier (existing) + sensitivity sliders (E.2).
  const aspPath = {} as Record<Product, Record<Year, number>>;
  for (const p of Object.keys(DEFAULT_INPUTS.pnl.aspPath) as Product[]) {
    const perProductMult = overrides.aspMultiplierByProduct[p] ?? 1;
    // E.2 slider — uniform haircut across an entire family.
    const familyMult =
      p === "DRAM_ex_HBM"
        ? overrides.dramAspHaircut
        : p === "NAND"
          ? 1
          : overrides.hbmAspHaircut; // HBM gens
    const totalMult = perProductMult * familyMult;
    const next = {} as Record<Year, number>;
    for (const y of YEARS) {
      next[y] = (DEFAULT_INPUTS.pnl.aspPath[p][y] ?? 0) * totalMult;
    }
    aspPath[p] = next;
  }

  // 2) Micron HBM mix multiplier (existing).
  const waferMix = { ...DEFAULT_INPUTS.supply.waferMix };
  if (overrides.muHbmMixMultiplier !== 1) {
    const muMix = { ...DEFAULT_INPUTS.supply.waferMix.Micron };
    for (const y of YEARS) {
      const orig = DEFAULT_INPUTS.supply.waferMix.Micron[y];
      const newHbm = Math.min(0.95, orig.HBM * overrides.muHbmMixMultiplier);
      const delta = newHbm - orig.HBM;
      const newDram = Math.max(0.0, orig.DRAM_ex_HBM - delta);
      const sum = newDram + newHbm + orig.NAND;
      muMix[y] = {
        DRAM_ex_HBM: newDram / sum,
        HBM: newHbm / sum,
        NAND: orig.NAND / sum,
      };
    }
    waferMix.Micron = muMix;
  }

  // 3) GM compression (E.2) — applied as a base-band shift across all
  // families (negative delta lowers GM uniformly).
  const gmByFamily =
    overrides.gmCompression !== 0
      ? Object.fromEntries(
          (["HBM", "DRAM_ex_HBM", "NAND"] as const).map((fam) => [
            fam,
            {
              ...DEFAULT_INPUTS.pnl.gmByFamily[fam],
              base: DEFAULT_INPUTS.pnl.gmByFamily[fam].base + overrides.gmCompression,
            },
          ]),
        ) as ModelInputs["pnl"]["gmByFamily"]
      : DEFAULT_INPUTS.pnl.gmByFamily;

  // 4) FY27 HBM unit uplift (E.2 — addresses OPEN_QUESTIONS B-1).
  let demand = DEFAULT_INPUTS.demand;
  if (overrides.fy27HbmUnitsUplift !== 1) {
    demand = {
      ...DEFAULT_INPUTS.demand,
      hbmAccelerators: DEFAULT_INPUTS.demand.hbmAccelerators.map((row) => ({
        ...row,
        unitsByYear: {
          ...row.unitsByYear,
          2027: row.unitsByYear[2027] * overrides.fy27HbmUnitsUplift,
        },
      })),
    };
  }

  return {
    ...DEFAULT_INPUTS,
    scenario,
    supply: { ...DEFAULT_INPUTS.supply, waferMix },
    demand,
    pnl: {
      ...DEFAULT_INPUTS.pnl,
      aspPath,
      gmByFamily,
      peMultipliers: overrides.peCompression,
    },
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
