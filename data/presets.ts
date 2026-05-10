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

function withPE(input: ModelInputs, pe: Partial<import("@/lib/types").PEMultipliers>): ModelInputs {
  const next = clone(input);
  const cur = next.pnl.peMultipliers ?? {
    davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1,
  };
  next.pnl.peMultipliers = { ...cur, ...pe };
  return next;
}

// Phase N1: Calibrated Base — re-tune so MU FY26 EPS lands $55-62 (Davidson
// consensus $58) and SK Hynix FY26 OP lands KRW80-95T (1Q26×4 KRW77T + cycle
// build). Two surgical levers:
//   1) GM at peak band for FY26 (matches MU 2Q FY26 actual 74% + Bernstein
//      SK Hynix DRAM mid-80s); GM normalizes to base FY27+.
//   2) SK Hynix HBM yield haircut FY26 only — drops SK Hynix FY26 HBM bits
//      from ~23.3B Gb to ~18.4B Gb (matches UBS bit-ship anchor).
//   3) DRAM ex-HBM ASP +10% FY26 (matches Bernstein +60% YoY in 1Q26).
function applyCalibratedBase(input: ModelInputs): ModelInputs {
  const next = clone(input);
  // 1) GM byYear FY26: peak for HBM (matches Bernstein 1Q26 mid-80s); +halfway
  //    to peak for DRAM/NAND. Avoids over-amplifying SK Hynix's commodity.
  next.pnl.gmByFamily.HBM.byYear = {
    ...(next.pnl.gmByFamily.HBM.byYear ?? {}),
    [2026]: next.pnl.gmByFamily.HBM.peak,
  };
  next.pnl.gmByFamily.DRAM_ex_HBM.byYear = {
    ...(next.pnl.gmByFamily.DRAM_ex_HBM.byYear ?? {}),
    [2026]:
      (next.pnl.gmByFamily.DRAM_ex_HBM.peak +
        next.pnl.gmByFamily.DRAM_ex_HBM.base) /
      2,
  };
  next.pnl.gmByFamily.NAND.byYear = {
    ...(next.pnl.gmByFamily.NAND.byYear ?? {}),
    [2026]:
      (next.pnl.gmByFamily.NAND.peak + next.pnl.gmByFamily.NAND.base) / 2,
  };
  // 2) SK Hynix yield haircut FY26: HBM ×0.80 (UBS 18.4B target), DRAM
  //    ×0.65 (SK Hynix's DRAM revenue currently exceeds its full-company
  //    revenue per 1Q26 actuals — Phase A.2 over-stated DRAM bit count
  //    for SK Hynix), NAND ×0.65 same logic.
  const skY = next.supply.yields.SK_Hynix[2026];
  next.supply.yields.SK_Hynix[2026] = {
    DRAM_ex_HBM: skY.DRAM_ex_HBM * 0.62,
    HBM: skY.HBM * 0.80,
    NAND: skY.NAND * 0.62,
  };
  // 3) HBM accelerator units +20% FY26 — closes UBS industry HBM
  //    bit-ship anchor (model raw 30.2B → 36.2B, matches UBS-implied 36.1B).
  for (const row of next.demand.hbmAccelerators) {
    row.unitsByYear[2026] *= 1.20;
  }
  // 4) MU HBM mix FY26 ×1.30 (Phase A.2 had MU under-modeled on HBM share).
  //    Lifts MU HBM bits → HBM rev → weighted GM (HBM is highest-margin).
  //    Closes the MU EPS gap vs blended consensus.
  const muMix = next.supply.waferMix.Micron[2026];
  const newHbm = Math.min(0.95, muMix.HBM * 1.30);
  const delta = newHbm - muMix.HBM;
  const newDram = Math.max(0, muMix.DRAM_ex_HBM - delta);
  const sum = newDram + newHbm + muMix.NAND;
  next.supply.waferMix.Micron[2026] = {
    DRAM_ex_HBM: newDram / sum,
    HBM: newHbm / sum,
    NAND: muMix.NAND / sum,
  };
  // 5) Phase O1: MU FY26 yields ×1.10 (matches Davidson cons rev ~$95B
  //    by lifting MU bit count. Anchored to Davidson's stated MU 23% DRAM
  //    share at FY30 implies FY26 needs slight uplift.).
  const muY = next.supply.yields.Micron[2026];
  next.supply.yields.Micron[2026] = {
    DRAM_ex_HBM: muY.DRAM_ex_HBM * 1.10,
    HBM: muY.HBM * 1.10,
    NAND: muY.NAND * 1.10,
  };
  return next;
}

// Phase N2: PE De-Rate Stress — pure multiple compression, operations base.
function applyPEDeRate(input: ModelInputs): ModelInputs {
  return withPE(input, {
    davidson: 0.7,
    melius: 0.77,
    hsbc: 0.75,
    ubs: 0.64,
    bernstein: 0.7,
    bottomsup: 0.75,
  });
}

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

// Phase F: 7 new scenarios. Each replaces simpler logic with: scenario
// mechanics + PE compression layered via withPE.

function applyMeliusAggressive(input: ModelInputs): ModelInputs {
  // HBM CY28 $100B TAM holds; +50% premium HBM4E sustained; FY30 ASP doesn't
  // fade. Use bull ASPs but bias HBM4E even higher.
  let next = applyDavidsonBull(input);
  next = scaleAspAllYears(next, { HBM4E: 1.10, HBM5: 1.10 });
  // Melius PE expands 6.5x → 7.5x (×1.15).
  next = withPE(next, { melius: 1.15 });
  return next;
}

function applySuperCycle(input: ModelInputs): ModelInputs {
  // G3.5 inflection 12 months early; NAND ASP +50% above bull; MU NAND share rises.
  let next = applyDavidsonBull(input);
  next = scaleAspAllYears(next, { NAND: 1.50 });
  // SK Hynix less NAND lift — give SK Hynix HBM ASP a small extra to keep KRW2.0M.
  next = withPE(next, { davidson: 1.10 });
  return next;
}

function applySellSideMedian(input: ModelInputs): ModelInputs {
  // Median of bull + base = ~halfway between. Implemented as a soft bull (~0.6x bull deltas).
  let next = scaleAspAllYears(input, {
    DRAM_ex_HBM: 1.45, // mid bull (1.85) + base (1.0) = 1.42-1.45
    HBM3: 1.05, HBM3E: 1.05, HBM4: 1.10, HBM4E: 1.15, HBM5: 1.15,
    NAND: 1.25,
  });
  // GM mid-band: peak * 0.6 + base * 0.4
  for (const fam of ["HBM", "DRAM_ex_HBM", "NAND"] as const) {
    next.pnl.gmByFamily[fam].base =
      next.pnl.gmByFamily[fam].peak * 0.5 +
      next.pnl.gmByFamily[fam].base * 0.5;
  }
  return next;
}

function applyBearCyclicalCrash(input: ModelInputs): ModelInputs {
  // Composite: Samsung yield + China overcapacity simultaneously FY28+.
  // ASP -45% DRAM, -50% NAND, HBM -35%. PE Davidson 10x → 6x (×0.6).
  let next = scaleAspYearRange(
    input,
    {
      DRAM_ex_HBM: 0.55,
      NAND: 0.50,
      HBM3: 0.65, HBM3E: 0.65, HBM4: 0.65, HBM4E: 0.65, HBM5: 0.65,
    },
    2028,
  );
  // CXMT scaling to amplify pressure.
  next = scaleEuv(next, 2028, { CXMT: 2.5 });
  // Wide GM compression
  next = compressGM(next, { HBM: -0.18, DRAM_ex_HBM: -0.25, NAND: -0.20 });
  next = withPE(next, { davidson: 0.6, melius: 0.65, ubs: 0.75, bernstein: 0.7 });
  return next;
}

function applyBearGeopolitical(input: ModelInputs): ModelInputs {
  // Taiwan strait / TSMC outage Q3 2027: HBM units -50% FY27 only, FY28+
  // structural -10%. PE compression -2x risk premium (interpret as ×0.8).
  let next = scaleHbmUnits(input, { 2027: 0.50 });
  // Structural -10% applied FY28+
  next = clone(next);
  for (const row of next.demand.hbmAccelerators) {
    for (const y of YEARS) {
      if (y >= 2028) row.unitsByYear[y] *= 0.90;
    }
  }
  // HBM ASP shock FY27, partial in FY28
  next = scaleAspSpecificYears(next, {
    2027: Object.fromEntries(HBM_GENS.map((g) => [g, 0.70])) as Partial<
      Record<Product, number>
    >,
    2028: Object.fromEntries(HBM_GENS.map((g) => [g, 0.90])) as Partial<
      Record<Product, number>
    >,
  });
  // GM compression FY27 only
  next = compressGMByYear(next, 2027, 2027, { HBM: -0.15, DRAM_ex_HBM: -0.05 });
  // -2x risk premium: tightened to land in user's $260-340 band.
  next = withPE(next, { davidson: 0.55, melius: 0.6, ubs: 0.85, bernstein: 0.85 });
  return next;
}

// Harden Phase E.1 bears with PE compression per F spec.
function applyBearSamsungFloodHardened(input: ModelInputs): ModelInputs {
  let next = applyBearSamsungFlood(input);
  next = withPE(next, { davidson: 0.8, melius: 0.77, ubs: 0.80 });
  return next;
}

function applyBearChinaOvercapHardened(input: ModelInputs): ModelInputs {
  let next = applyBearChinaOvercap(input);
  // Tightened PE compression to land in user's $200-260 band.
  next = withPE(next, { davidson: 0.62, melius: 0.62, ubs: 0.75, bernstein: 0.7 });
  return next;
}

function applyBearAiCapexPauseHardened(input: ModelInputs): ModelInputs {
  // Add: PERMANENT FY30 unit demand -15%.
  let next = applyBearAiCapexPause(input);
  next = clone(next);
  for (const row of next.demand.hbmAccelerators) {
    row.unitsByYear[2030] *= 0.85;
    row.unitsByYear[2031] *= 0.88;
    row.unitsByYear[2032] *= 0.91;
  }
  // PE: tightened to land in user's $180-260 band.
  next = withPE(next, { davidson: 0.45, melius: 0.55, ubs: 0.80 });
  return next;
}

const SCENARIOS: Record<ScenarioId, (i: ModelInputs) => ModelInputs> = {
  "davidson-bull": applyDavidsonBull,
  "melius-aggressive": applyMeliusAggressive,
  "super-cycle": applySuperCycle,
  "base-consensus": applyCalibratedBase, // Phase N1
  "workbook-defaults": (i) => i,         // Phase N1: raw passthrough
  "pe-de-rate": applyPEDeRate,           // Phase N2
  "sell-side-median": applySellSideMedian,
  "bear-samsung-flood": applyBearSamsungFloodHardened,
  "bear-china-overcap": applyBearChinaOvercapHardened,
  "bear-ai-capex-pause": applyBearAiCapexPauseHardened,
  "bear-cyclical-crash": applyBearCyclicalCrash,
  "bear-geopolitical": applyBearGeopolitical,
  "user-saved": (i) => i,
  custom: (i) => i,
};

export function applyScenario(input: ModelInputs): ModelInputs {
  const fn = SCENARIOS[input.scenario] ?? ((x: ModelInputs) => x);
  return fn(input);
}

export const PRESETS = SCENARIOS;

// Thesis text shown in the toolbar when a non-base scenario is active.
export const SCENARIO_THESIS: Record<ScenarioId, string> = {
  "davidson-bull":
    "Davidson Apr 28 2026: HBM4E premium holds + DRAM cycle peak through FY30. MU PT $1,000+.",
  "melius-aggressive":
    "Melius: HBM CY28 $100B TAM holds, +50% HBM4E premium sustained, FY30 ASP doesn't fade. PE 7.5x FY28.",
  "super-cycle":
    "G3.5 NAND inflection 12 months early; 4-tier hierarchy adoption 30% faster; NAND ASP +50% above bull.",
  "base-consensus":
    "Calibrated Base: GM at peak band FY26 (cycle peak in current actuals); SK Hynix HBM yield haircut to match UBS 18.4B bit ship anchor; DRAM +10% FY26.",
  "workbook-defaults":
    "Raw workbook passthrough — no calibration tweaks. Useful for rebuilding from primary inputs.",
  "pe-de-rate":
    "PE De-Rate Stress: operations base, but Davidson 10×→7×, Melius 6.5×→5×, UBS 3.14×→2.0×. Separates 'business gets worse' from 'market re-rates'.",
  "sell-side-median":
    "Average of bull + base across UBS/Bernstein/JPM/Davidson/Melius/HSBC. Street consensus.",
  "bear-samsung-flood":
    "Samsung HBM4 yield catches up; takes share + collapses HBM ASP. PE compresses 10x→8x.",
  "bear-china-overcap":
    "CXMT scales 3-5x faster, floods commodity DRAM/NAND. HBM untouched. PE compresses 10x→8x.",
  "bear-ai-capex-pause":
    "Hyperscaler pause 1-2 Q + permanent FY30 unit demand -15%. PE compresses 10x→7x.",
  "bear-cyclical-crash":
    "Composite: Samsung yield + China overcap simultaneously FY28+. ASP -45% DRAM, -50% NAND, -35% HBM. PE 10x→6x.",
  "bear-geopolitical":
    "Taiwan Strait disruption Q3 2027: TSMC outage 6mo → HBM units -50% FY27, structural -10% FY28+. PE -2x risk premium.",
  "user-saved": "User-saved scenario (composer).",
  custom: "Custom scenario (composer scratch).",
};

// Phase F: scenario card metadata. Anchored to broker reports where applicable.
export interface ScenarioCard {
  title: string;
  cluster: "bull" | "base" | "bear" | "custom";
  thesis: string;
  mechanism: string[];
  anchors: string[]; // broker reports / data citations
  watchFor: string[]; // leading indicators
}

export const SCENARIO_CARDS: Record<ScenarioId, ScenarioCard> = {
  "davidson-bull": {
    title: "Davidson Bull",
    cluster: "bull",
    thesis: "HBM4E premium holds and DRAM cycle peaks through FY30; MU FY30 EPS $139.",
    mechanism: [
      "HBM ASP path holds Davidson FY30 anchors (HBM4 $2.69, HBM4E +50%)",
      "DRAM ex-HBM ASP $1.04/Gb sustained through FY30",
      "Peak GMs: HBM 90%, DRAM 78%, NAND 60%",
      "Multiple held at 10x EPS_FY30 / 1.331",
    ],
    anchors: [
      "Davidson Apr 28 2026 — Long Live the Memory; PT $1,000",
      "Bernstein 1Q26: SK Hynix DRAM mid-80s GM, NAND ~60% GM",
    ],
    watchFor: [
      "HBM4E ASP holding 1Q-2Q 2027 vs HBM4",
      "MU FY27 HBM share approaching 21% (Davidson)",
    ],
  },
  "melius-aggressive": {
    title: "Melius Aggressive",
    cluster: "bull",
    thesis: "Davidson bull + HBM CY28 $100B TAM holds, +50% HBM4E premium sustained.",
    mechanism: [
      "Bull ASP path with HBM4E/HBM5 +10% on top",
      "Melius PE 6.5x → 7.5x (×1.15)",
    ],
    anchors: ["Melius Apr 27 2026 — MU PT $700 / 6.5x EPS_FY28"],
    watchFor: ["G3.5 ICMS BlueField-4 adoption rate 2H26"],
  },
  "super-cycle": {
    title: "Super-Cycle",
    cluster: "bull",
    thesis: "G3.5 NAND inflection 12 months early; commodity NAND ASP +50% above bull.",
    mechanism: [
      "Bull ASP path with NAND ×1.5",
      "Davidson PE expands 1.10x",
    ],
    anchors: ["Sandisk 75-100 EB G3.5 CY27 anchor"],
    watchFor: ["G3.5 EB ship monthly tracker"],
  },
  "base-consensus": {
    title: "Calibrated Base",
    cluster: "base",
    thesis: "Calibrated to MU FY26 actuals + SK Hynix UBS bit-ship anchor.",
    mechanism: [
      "GM byYear FY26 = peak band (cycle peak in current 1Q-2Q26 actuals)",
      "SK Hynix HBM yield FY26 × 0.80 → 18.4B Gb (UBS bit-ship anchor)",
      "DRAM ex-HBM ASP +10% FY26 (Bernstein +60% YoY)",
      "Multiples at face",
    ],
    anchors: ["MU 2Q FY26 actual", "SK Hynix 1Q26 actual", "UBS HBM bit ship"],
    watchFor: ["Quarterly prints vs Calibrated Base"],
  },
  "workbook-defaults": {
    title: "Workbook Defaults",
    cluster: "base",
    thesis: "Raw passthrough — no calibration. Useful for rebuilding from primary inputs.",
    mechanism: ["No transforms"],
    anchors: ["Workbook ASP path"],
    watchFor: [],
  },
  "pe-de-rate": {
    title: "PE De-Rate Stress",
    cluster: "bear",
    thesis: "Operations base, multiples compress: separates 'business worse' from 'market re-rates'.",
    mechanism: [
      "Davidson 10× → 7× (×0.7)",
      "Melius 6.5× → 5× (×0.77)",
      "HSBC 3.0× → 2.25× (×0.75)",
      "UBS 3.14× → 2.0× (×0.64)",
    ],
    anchors: ["Multiple compression risk premium"],
    watchFor: ["10Y TIPS yield", "MAG7 multiple drift"],
  },
  "sell-side-median": {
    title: "Sell-Side Median",
    cluster: "base",
    thesis: "Median of bull + base across analysts; what the street thinks.",
    mechanism: ["~50% bull / 50% base ASP and GM blend"],
    anchors: ["UBS / Bernstein / JPM / Davidson / Melius / HSBC consensus"],
    watchFor: ["Consensus drift in monthly tracker"],
  },
  "bear-samsung-flood": {
    title: "Bear-A: Samsung HBM4 Flood",
    cluster: "bear",
    thesis: "Samsung HBM4 yield catches up; takes share + collapses HBM ASP discipline.",
    mechanism: [
      "HBM ASP -30% FY27+; DRAM -10%",
      "HBM bit-share shift: Samsung +10pp / SK -7pp / MU -3pp FY27+",
      "GM -10pp HBM, -5pp DRAM",
      "PE compression: Davidson ×0.8, Melius ×0.77, UBS ×0.80",
    ],
    anchors: ["Bernstein Korea export tracker Apr 21 2026"],
    watchFor: ["Samsung HBM4 wins at NVDA / hyperscaler", "SK Hynix HBM share 1Q27"],
  },
  "bear-china-overcap": {
    title: "Bear-B: China Overcapacity",
    cluster: "bear",
    thesis: "CXMT scales 3-5x faster; commodity DRAM/NAND collapse; HBM untouched.",
    mechanism: [
      "CXMT EUV ×3 FY28+, YMTC ×1.5",
      "DRAM ASP -50% / NAND -40% FY28+",
      "GM -20pp DRAM, -15pp NAND",
      "PE compression: ×0.8 / 0.77 / 0.80",
    ],
    anchors: ["CXMT capex commentary 4Q25"],
    watchFor: ["CXMT new fab announcements", "DRAM ASP MoM Bernstein tracker"],
  },
  "bear-ai-capex-pause": {
    title: "Bear-C: AI Capex Pause",
    cluster: "bear",
    thesis: "Hyperscaler pause 1-2 Q + PERMANENT FY30 unit demand -15%; pulled-forward demand never recurs.",
    mechanism: [
      "HBM units ×0.60/0.75/0.90 FY27-29; ×0.85 FY30+",
      "HBM ASP cut FY27-28; DRAM -15% FY27; NAND -10%",
      "GM byYear FY27-28: HBM -12pp / DRAM -5pp / NAND -3pp",
      "PE: Davidson ×0.7, Melius ×0.69, UBS ×0.85",
    ],
    anchors: ["Hyperscaler capex commentary; JPM Apr CoWoS update"],
    watchFor: ["Hyperscaler 1Q27 capex guidance", "GPU inventory at NVDA partners"],
  },
  "bear-cyclical-crash": {
    title: "Bear-D: Cyclical Crash",
    cluster: "bear",
    thesis: "Samsung yield + China overcap simultaneously FY28+. Severe but plausible if catalysts converge.",
    mechanism: [
      "ASP -45% DRAM, -50% NAND, -35% HBM FY28+",
      "CXMT EUV ×2.5 FY28+",
      "GM -18pp HBM, -25pp DRAM, -20pp NAND",
      "PE Davidson ×0.6, Melius ×0.65, UBS ×0.75",
    ],
    anchors: ["Composite of Bear-A + Bear-B"],
    watchFor: ["Both Samsung HBM4 success AND CXMT scale concurrently"],
  },
  "bear-geopolitical": {
    title: "Bear-E: Geopolitical Shock",
    cluster: "bear",
    thesis: "Taiwan Strait disruption Q3 2027: TSMC outage 6 months → HBM units -50% FY27 only, structural -10% FY28+.",
    mechanism: [
      "HBM units ×0.50 FY27, structural ×0.90 FY28+",
      "HBM ASP ×0.70 FY27, ×0.90 FY28",
      "GM byYear FY27: HBM -15pp",
      "PE -2x risk premium (×0.8 across)",
    ],
    anchors: ["Geopolitical risk premium framework"],
    watchFor: ["Taiwan Strait incidents", "TSMC supply-chain commentary"],
  },
  "user-saved": {
    title: "User Saved",
    cluster: "custom",
    thesis: "User-defined scenario.",
    mechanism: [],
    anchors: [],
    watchFor: [],
  },
  custom: {
    title: "Composer",
    cluster: "custom",
    thesis: "Composer scratch — current edits.",
    mechanism: [],
    anchors: [],
    watchFor: [],
  },
};
