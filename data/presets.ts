// Scenario presets. Each preset transforms ModelInputs by adjusting ASPs,
// GMs, supply mix, demand units, or any combination thereof. Phase A supply
// volumes and Phase B demand volumes are unchanged for ASP-only scenarios;
// the bears mutate the supply or demand stack to capture share/volume shocks.
//
// Davidson Bull        — HBM4E premium holds + DRAM cycle peak sustained.
// Base Consensus       — workbook ASP_Path; GM family base.
// Bear-A Samsung Flood — HBM ASP -30% FY27+, MU/SK HBM share loss to Samsung,
//                        DRAM -10%, GM compression -10pp HBM / -5pp DRAM.
// Bear-B China Overcap — CXMT EUV ×3 FY28+, YMTC ×1.5; DRAM -50% / NAND -40%
//                        FY28+; HBM untouched; GM -20pp DRAM / -15pp NAND.
// Bear-C AI Capex Pause— HBM accelerator units cut FY27 -40% / FY28 -25% /
//                        FY29 -10%; HBM ASP -25/-10/0 FY27-29; DRAM -15% FY27;
//                        NAND -10%; GM byYear FY27-28 hit.

import type {
  Maker,
  ModelInputs,
  Product,
  ScenarioId,
  Year,
} from "@/lib/types";
import { HBM_GENS, MAKERS, YEARS } from "@/data/constants";

// ---------- helpers --------------------------------------------------------

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

function scaleAspAllYears(
  input: ModelInputs,
  multByProduct: Partial<Record<Product, number>>,
): ModelInputs {
  const next = clone(input);
  for (const p of Object.keys(multByProduct) as Product[]) {
    const m = multByProduct[p] ?? 1;
    if (m === 1) continue;
    for (const y of YEARS) next.pnl.aspPath[p][y] *= m;
  }
  return next;
}

function scaleAspYearRange(
  input: ModelInputs,
  multByProduct: Partial<Record<Product, number>>,
  fromYear: Year,
): ModelInputs {
  const next = clone(input);
  for (const p of Object.keys(multByProduct) as Product[]) {
    const m = multByProduct[p] ?? 1;
    if (m === 1) continue;
    for (const y of YEARS) {
      if (y >= fromYear) next.pnl.aspPath[p][y] *= m;
    }
  }
  return next;
}

function scaleAspSpecificYears(
  input: ModelInputs,
  perYearMult: Partial<Record<Year, Partial<Record<Product, number>>>>,
): ModelInputs {
  const next = clone(input);
  for (const yk of Object.keys(perYearMult)) {
    const y = Number(yk) as Year;
    const map = perYearMult[y]!;
    for (const p of Object.keys(map) as Product[]) {
      next.pnl.aspPath[p][y] *= map[p]!;
    }
  }
  return next;
}

function setGM(
  input: ModelInputs,
  band: "base" | "peak" | "sustained",
): ModelInputs {
  const next = clone(input);
  for (const fam of ["HBM", "DRAM_ex_HBM", "NAND"] as const) {
    next.pnl.gmByFamily[fam].base = next.pnl.gmByFamily[fam][band];
  }
  return next;
}

function compressGM(
  input: ModelInputs,
  deltas: { HBM?: number; DRAM_ex_HBM?: number; NAND?: number },
): ModelInputs {
  const next = clone(input);
  for (const fam of ["HBM", "DRAM_ex_HBM", "NAND"] as const) {
    const d = deltas[fam] ?? 0;
    if (d !== 0) next.pnl.gmByFamily[fam].base += d;
  }
  return next;
}

function compressGMByYear(
  input: ModelInputs,
  fromYear: Year,
  toYear: Year,
  deltas: { HBM?: number; DRAM_ex_HBM?: number; NAND?: number },
): ModelInputs {
  const next = clone(input);
  for (const fam of ["HBM", "DRAM_ex_HBM", "NAND"] as const) {
    const d = deltas[fam] ?? 0;
    if (d === 0) continue;
    const band = next.pnl.gmByFamily[fam];
    band.byYear ??= {};
    for (const y of YEARS) {
      if (y >= fromYear && y <= toYear) {
        band.byYear[y] = (band.byYear[y] ?? band.base) + d;
      }
    }
  }
  return next;
}

// Shift HBM wafer-mix between makers from a given year onward. `shifts` is
// per-maker percentage-point delta on .HBM (positive = more HBM share).
// Delta is rebalanced against DRAM_ex_HBM so per-maker mix still sums to 1.0;
// NAND mix is preserved.
function shiftHbmMix(
  input: ModelInputs,
  fromYear: Year,
  shiftsPP: Partial<Record<Maker, number>>,
): ModelInputs {
  const next = clone(input);
  for (const maker of MAKERS) {
    const dpp = shiftsPP[maker] ?? 0;
    if (dpp === 0) continue;
    for (const y of YEARS) {
      if (y < fromYear) continue;
      const m = next.supply.waferMix[maker][y];
      const newHbm = Math.max(0, Math.min(0.95, m.HBM + dpp / 100));
      const realDelta = newHbm - m.HBM;
      const newDram = Math.max(0, m.DRAM_ex_HBM - realDelta);
      // Renormalize so triple sums to 1.0 (in case of bound clipping).
      const sum = newDram + newHbm + m.NAND;
      next.supply.waferMix[maker][y] = {
        DRAM_ex_HBM: newDram / sum,
        HBM: newHbm / sum,
        NAND: m.NAND / sum,
      };
    }
  }
  return next;
}

// Multiplicatively scale per-maker EUV inventory from `fromYear` onward.
function scaleEuv(
  input: ModelInputs,
  fromYear: Year,
  scales: Partial<Record<Maker, number>>,
): ModelInputs {
  const next = clone(input);
  for (const maker of MAKERS) {
    const m = scales[maker] ?? 1;
    if (m === 1) continue;
    for (const y of YEARS) {
      if (y >= fromYear) next.supply.euvInventory[maker][y] *= m;
    }
  }
  return next;
}

// Multiplicatively scale HBM accelerator unit volumes per year.
// `multByYear` indexes years explicitly so unspecified years stay at 1.0.
function scaleHbmUnits(
  input: ModelInputs,
  multByYear: Partial<Record<Year, number>>,
): ModelInputs {
  const next = clone(input);
  for (const row of next.demand.hbmAccelerators) {
    for (const y of YEARS) {
      const m = multByYear[y];
      if (m === undefined || m === 1) continue;
      row.unitsByYear[y] *= m;
    }
  }
  return next;
}

// ---------- scenarios ------------------------------------------------------

function applyDavidsonBull(input: ModelInputs): ModelInputs {
  // ASPs lift toward Davidson FY30 anchors (DRAM 1.04, HBM4 stable, HBM4E
  // premium holds, NAND 0.0275). Multipliers calibrated to land MU FY30 rev
  // around Davidson $393B and PT $1,000+.
  let next = scaleAspAllYears(input, {
    DRAM_ex_HBM: 1.85,
    HBM3: 1.10,
    HBM3E: 1.10,
    HBM4: 1.20,
    HBM4E: 1.30,
    HBM5: 1.30,
    NAND: 1.50,
  });
  next = setGM(next, "peak");
  return next;
}

function applyBearSamsungFlood(input: ModelInputs): ModelInputs {
  // 1) HBM ASP -30% FY27+ across all gens (LTAs broken).
  let next = scaleAspYearRange(
    input,
    Object.fromEntries(HBM_GENS.map((g) => [g, 0.70])) as Partial<
      Record<Product, number>
    >,
    2027,
  );
  // 2) DRAM ex-HBM ASP -10% all years.
  next = scaleAspAllYears(next, { DRAM_ex_HBM: 0.90 });
  // 3) HBM bit-share shift FY27+: Samsung +10pp, SK Hynix -7pp, MU -3pp.
  //    Implemented as a wafer-mix .HBM shift rebalanced against DRAM_ex_HBM.
  next = shiftHbmMix(next, 2027, {
    Samsung: +10,
    SK_Hynix: -7,
    Micron: -3,
  });
  // 4) GM compression: HBM -10pp, DRAM -5pp.
  next = compressGM(next, { HBM: -0.10, DRAM_ex_HBM: -0.05 });
  return next;
}

function applyBearChinaOvercap(input: ModelInputs): ModelInputs {
  // 1) DRAM ex-HBM ASP -50% FY28+, NAND ASP -40% FY28+. HBM untouched.
  let next = scaleAspYearRange(
    input,
    { DRAM_ex_HBM: 0.50, NAND: 0.60 },
    2028,
  );
  // 2) CXMT EUV ×3 FY28+ ("scales 3-5x faster"); YMTC ×1.5.
  //    Industry totals grow → MU/SK/Samsung commodity share drops naturally.
  next = scaleEuv(next, 2028, { CXMT: 3.0, YMTC: 1.5 });
  // 3) GM compression: DRAM -20pp, NAND -15pp; HBM holds.
  next = compressGM(next, { DRAM_ex_HBM: -0.20, NAND: -0.15 });
  return next;
}

function applyBearAiCapexPause(input: ModelInputs): ModelInputs {
  // 1) HBM accelerator units: ×0.60 FY27, ×0.75 FY28, ×0.90 FY29.
  let next = scaleHbmUnits(input, { 2027: 0.60, 2028: 0.75, 2029: 0.90 });
  // 2) HBM ASP: ×0.75 FY27, ×0.90 FY28, ×1.0 FY29.
  next = scaleAspSpecificYears(next, {
    2027: Object.fromEntries(HBM_GENS.map((g) => [g, 0.75])) as Partial<
      Record<Product, number>
    >,
    2028: Object.fromEntries(HBM_GENS.map((g) => [g, 0.90])) as Partial<
      Record<Product, number>
    >,
  });
  // 3) DRAM ex-HBM ASP -15% FY27 (server downgrade).
  next = scaleAspSpecificYears(next, { 2027: { DRAM_ex_HBM: 0.85 } });
  // 4) NAND ASP -10% all years (less correlated).
  next = scaleAspAllYears(next, { NAND: 0.90 });
  // 5) GM byYear: FY27-28 HBM -12pp / DRAM -5pp / NAND -3pp.
  next = compressGMByYear(next, 2027, 2028, {
    HBM: -0.12,
    DRAM_ex_HBM: -0.05,
    NAND: -0.03,
  });
  return next;
}

const SCENARIOS: Record<ScenarioId, (i: ModelInputs) => ModelInputs> = {
  "davidson-bull": applyDavidsonBull,
  "base-consensus": (i) => i,
  "bear-samsung-flood": applyBearSamsungFlood,
  "bear-china-overcap": applyBearChinaOvercap,
  "bear-ai-capex-pause": applyBearAiCapexPause,
  custom: (i) => i,
};

export function applyScenario(input: ModelInputs): ModelInputs {
  const fn = SCENARIOS[input.scenario] ?? ((x: ModelInputs) => x);
  return fn(input);
}

export const PRESETS = SCENARIOS;

// Thesis text shown in the toolbar when a bear is active.
export const SCENARIO_THESIS: Record<ScenarioId, string> = {
  "davidson-bull":
    "Davidson Apr 28 2026: HBM4E premium holds + DRAM cycle peak through FY30. MU PT $1,000+.",
  "base-consensus":
    "Workbook defaults — cycle softens through FY30, HBM LTA discipline holds.",
  "bear-samsung-flood":
    "Samsung HBM4 yield catches up faster than Bernstein expects; takes share + collapses HBM ASP discipline.",
  "bear-china-overcap":
    "CXMT scales 3-5x faster, floods commodity DRAM/NAND. HBM untouched (China can't make at scale).",
  "bear-ai-capex-pause":
    "Hyperscaler capex pauses 1-2 quarters; AI accelerator unit demand shock then recovers FY29.",
  custom: "Custom scenario.",
};
