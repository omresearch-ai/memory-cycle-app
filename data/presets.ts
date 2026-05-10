// Scenario presets. Each preset transforms ModelInputs by adjusting ASPs
// and GMs. Phase A supply and Phase B demand are unchanged across scenarios
// (volume thesis is held constant; price/margin thesis varies).
//
// Davidson bull   — HBM4E premium holds through FY30; DRAM tightness 1.15+;
//                   Bernstein CY26 ASP cycle peak sustained partially through
//                   FY28. Davidson FY30 ASPs: DRAM $1.04, HBM $2.69, NAND
//                   $0.0275/Gb. GM at family peaks.
// Base consensus  — Workbook ASP_Path; GM family base.
// Cyclical bear   — LTAs break FY28; Samsung HBM4 floods market;
//                   ASP -30% across products; GM at family sustained.

import type { ModelInputs, ScenarioId } from "@/lib/types";
import { PRODUCTS, YEARS, type Product } from "@/data/constants";

function scaleAsp(
  input: ModelInputs,
  multByProduct: Partial<Record<Product, number>>,
): ModelInputs {
  const aspPath = { ...input.pnl.aspPath } as Record<
    Product,
    Record<number, number>
  >;
  for (const p of PRODUCTS) {
    const m = multByProduct[p] ?? 1;
    if (m === 1) continue;
    const next = {} as Record<number, number>;
    for (const y of YEARS) next[y] = (input.pnl.aspPath[p][y] ?? 0) * m;
    aspPath[p] = next as never;
  }
  return {
    ...input,
    pnl: { ...input.pnl, aspPath: aspPath as never },
  };
}

function setGM(
  input: ModelInputs,
  band: "base" | "peak" | "sustained",
): ModelInputs {
  const gm = input.pnl.gmByFamily;
  return {
    ...input,
    pnl: {
      ...input.pnl,
      gmByFamily: {
        HBM:         { ...gm.HBM,         base: gm.HBM[band] },
        DRAM_ex_HBM: { ...gm.DRAM_ex_HBM, base: gm.DRAM_ex_HBM[band] },
        NAND:        { ...gm.NAND,        base: gm.NAND[band] },
      },
    },
  };
}

function applyDavidsonBull(input: ModelInputs): ModelInputs {
  // ASPs lift toward Davidson FY30 anchors (DRAM 1.04, HBM4 stable, HBM4E
  // premium holds, NAND 0.0275). Multipliers calibrated to land MU FY30 rev
  // around Davidson $393B and PT $1,000+.
  const lifted = scaleAsp(input, {
    DRAM_ex_HBM: 1.85, // 0.55 → 1.02 (≈ Davidson 1.04)
    HBM3:        1.10,
    HBM3E:       1.10,
    HBM4:        1.20, // 2.50 → 3.00 (Davidson 2.69 with premium)
    HBM4E:       1.30, // 3.50 → 4.55
    HBM5:        1.30,
    NAND:        1.50, // 0.018 → 0.027 (≈ Davidson 0.0275)
  });
  return setGM(lifted, "peak");
}

function applyCyclicalBear(input: ModelInputs): ModelInputs {
  // -30% ASP shock across all products (LTAs break, oversupply). GMs collapse
  // toward sustained band.
  const cut = scaleAsp(input, {
    DRAM_ex_HBM: 0.65,
    HBM3:        0.70,
    HBM3E:       0.70,
    HBM4:        0.70,
    HBM4E:       0.70,
    HBM5:        0.70,
    NAND:        0.65,
  });
  return setGM(cut, "sustained");
}

const SCENARIOS: Record<ScenarioId, (i: ModelInputs) => ModelInputs> = {
  "davidson-bull": applyDavidsonBull,
  "base-consensus": (i) => i,
  "cyclical-bear": applyCyclicalBear,
  custom: (i) => i,
};

export function applyScenario(input: ModelInputs): ModelInputs {
  const fn = SCENARIOS[input.scenario] ?? ((x: ModelInputs) => x);
  return fn(input);
}

export const PRESETS = SCENARIOS;
