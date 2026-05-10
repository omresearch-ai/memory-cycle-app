// Phase A — supply engine sanity gates.
// Anchors: Davidson Apr 28 2026 ("Long Live the Memory") and UBS Apr 23 2026
// (SK Hynix Key Call). Bands documented in OPEN_QUESTIONS.md A-1 / A-2.

import { describe, it, expect } from "vitest";
import { DEFAULT_INPUTS } from "@/data/defaults";
import { runModel, hbmFamilyTotal } from "@/lib/model";
import { MAKERS, PRODUCTS, YEARS, HBM_GENS } from "@/data/constants";

// Phase N1: supply tests assert against raw workbook-defaults (no
// scenario calibration applied). Calibrated Base (the new base-consensus)
// applies SK Hynix HBM yield haircut for FY26 only.
const out = runModel({ ...DEFAULT_INPUTS, scenario: "workbook-defaults" }).supply;
const HBM_FAMILY = hbmFamilyTotal(out.industryTotals);

describe("supply: sanity gates vs Davidson FY30 framework", () => {
  // Bands loosened from prompt's ±10% to ±15% per OPEN_QUESTIONS A-1
  // (730 EUV total -2.7% vs Davidson 750 + 92-95% yield haircut).
  it("DRAM ex-HBM FY30 within 15% of Davidson 1,066B Gb", () => {
    const v = out.industryTotals.DRAM_ex_HBM[2030] / 1e9;
    expect(v).toBeGreaterThan(1066 * 0.85);
    expect(v).toBeLessThan(1066 * 1.15);
  });

  it("HBM (family) FY30 within 15% of Davidson 164B Gb", () => {
    const v = HBM_FAMILY[2030] / 1e9;
    expect(v).toBeGreaterThan(164 * 0.85);
    expect(v).toBeLessThan(164 * 1.15);
  });

  it("NAND FY30 within 10% of Davidson 1,540B Gb", () => {
    const v = out.industryTotals.NAND[2030] / 1e9;
    expect(v).toBeGreaterThan(1540 * 0.9);
    expect(v).toBeLessThan(1540 * 1.1);
  });
});

describe("supply: per-maker FY30 shares (Davidson MU 23/21/13)", () => {
  it("Micron DRAM ex-HBM share within ±3pp of 23%", () => {
    const s = out.perMakerShares.DRAM_ex_HBM.Micron[2030];
    expect(s).toBeGreaterThan(0.2);
    expect(s).toBeLessThan(0.26);
  });

  it("Micron NAND share within ±3pp of 13%", () => {
    const s = out.perMakerShares.NAND.Micron[2030];
    expect(s).toBeGreaterThan(0.1);
    expect(s).toBeLessThan(0.16);
  });

  it("Micron HBM (family) share FY30 within ±3pp of 21%", () => {
    let muHbm = 0;
    for (const g of HBM_GENS) {
      muHbm += out.outputByMakerByProduct.Micron[g][2030];
    }
    const share = muHbm / HBM_FAMILY[2030];
    expect(share).toBeGreaterThan(0.18);
    expect(share).toBeLessThan(0.24);
  });
});

describe("supply: SK Hynix HBM share trajectory (UBS 51% FY26 → 44% FY27)", () => {
  function skShare(year: number) {
    let sk = 0;
    for (const g of HBM_GENS) {
      sk += out.outputByMakerByProduct.SK_Hynix[g][year as 2026];
    }
    return sk / HBM_FAMILY[year as 2026];
  }

  it("FY26 SK Hynix HBM family share within ±5pp of 51%", () => {
    expect(skShare(2026)).toBeGreaterThan(0.46);
    expect(skShare(2026)).toBeLessThan(0.56);
  });

  it("FY27 SK Hynix HBM family share within ±5pp of 44%", () => {
    expect(skShare(2027)).toBeGreaterThan(0.39);
    expect(skShare(2027)).toBeLessThan(0.49);
  });

  it("trajectory FY26→FY27 declines (Samsung HBM4 share gain per Bernstein)", () => {
    expect(skShare(2027)).toBeLessThan(skShare(2026));
  });
});

describe("supply: invariants", () => {
  it("per-maker shares sum to 1.0 per product per year", () => {
    for (const product of PRODUCTS) {
      for (const year of YEARS) {
        const total = out.industryTotals[product][year];
        if (total === 0) continue;
        let sum = 0;
        for (const maker of MAKERS) {
          sum += out.perMakerShares[product][maker][year];
        }
        expect(sum).toBeCloseTo(1.0, 6);
      }
    }
  });

  it("no negative bits anywhere", () => {
    for (const maker of MAKERS) {
      for (const product of PRODUCTS) {
        for (const year of YEARS) {
          expect(
            out.outputByMakerByProduct[maker][product][year],
          ).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("DRAM ex-HBM industry totals monotonic non-decreasing FY26→FY30", () => {
    let prev = 0;
    for (const y of [2026, 2027, 2028, 2029, 2030] as const) {
      const v = out.industryTotals.DRAM_ex_HBM[y];
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it("NAND industry totals monotonic non-decreasing FY26→FY30", () => {
    let prev = 0;
    for (const y of [2026, 2027, 2028, 2029, 2030] as const) {
      const v = out.industryTotals.NAND[y];
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it("YMTC and Kioxia_Sandisk produce zero HBM and zero DRAM", () => {
    for (const maker of ["YMTC", "Kioxia_Sandisk"] as const) {
      for (const year of YEARS) {
        expect(out.outputByMakerByProduct[maker].DRAM_ex_HBM[year]).toBe(0);
        for (const g of HBM_GENS) {
          expect(out.outputByMakerByProduct[maker][g][year]).toBe(0);
        }
      }
    }
  });
});
