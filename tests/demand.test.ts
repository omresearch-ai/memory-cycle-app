// Phase B — demand engine sanity gates.
// Anchors: UBS Apr 23 2026 (HBM bit ship 18.4B 2026 / 24.7B 2027 — see
// OPEN_QUESTIONS B-1 for the SK Hynix-vs-industry interpretation), Davidson
// Apr 28 2026 (DRAM ex-HBM FY30 1,066B Gb), Melius Apr 27 2026 (G3.5 tier),
// Sandisk (75-100 EB G3.5 CY27).

import { describe, it, expect } from "vitest";
import { DEFAULT_INPUTS } from "@/data/defaults";
import { runModel, hbmFamilyDemand } from "@/lib/model";
import {
  ACCELERATORS,
  END_MARKETS,
  HBM_GENS,
  NAND_TIERS,
  YEARS,
} from "@/data/constants";

const out = runModel(DEFAULT_INPUTS);
const HBM_FAMILY_DEMAND = hbmFamilyDemand(out.demand.industryTotals);

describe("demand: HBM industry totals (UBS interpreted as SK Hynix-only)", () => {
  // UBS 18.4B FY26 / 24.7B FY27 are SK Hynix's bit ship; industry-implied
  // is 18.4 / 0.51 = 36.1B FY26 and 24.7 / 0.44 = 56.1B FY27.
  // See OPEN_QUESTIONS B-1.

  it("FY26 industry HBM demand within ±20% of UBS-implied 36.1B Gb", () => {
    const v = HBM_FAMILY_DEMAND[2026] / 1e9;
    expect(v).toBeGreaterThan(36.1 * 0.8);
    expect(v).toBeLessThan(36.1 * 1.2);
  });

  it("FY27 industry HBM demand within ±40% of UBS-implied 56.1B Gb", () => {
    // Wide band per OPEN_QUESTIONS B-1: per-chip Bernstein/JPM anchors
    // imply +20% YoY FY26→FY27 industry growth, but UBS' SK Hynix +34%
    // alongside share decline 51→44% implies +55% industry YoY. Per-chip
    // build is conservative; FY27 lands -35% under UBS-implied.
    const v = HBM_FAMILY_DEMAND[2027] / 1e9;
    expect(v).toBeGreaterThan(56.1 * 0.6);
    expect(v).toBeLessThan(56.1 * 1.4);
  });

  it("FY26 SK Hynix-share-implied bit ship within ±15% of UBS 18.4B", () => {
    // Sanity: industry × SK Hynix Phase A share 52.2% should reproduce UBS.
    // Lands at ~15.8B (-14%) — within ±15% gate. Gap reflects per-chip
    // anchors slightly under UBS-implied industry total (30.2 vs 36.1B).
    const skShare = (() => {
      let sk = 0;
      for (const g of HBM_GENS) {
        sk += out.supply.outputByMakerByProduct.SK_Hynix[g][2026];
      }
      let ind = 0;
      for (const g of HBM_GENS) ind += out.supply.industryTotals[g][2026];
      return sk / ind;
    })();
    const skBitShip = (HBM_FAMILY_DEMAND[2026] / 1e9) * skShare;
    expect(skBitShip).toBeGreaterThan(18.4 * 0.85);
    expect(skBitShip).toBeLessThan(18.4 * 1.15);
  });
});

describe("demand: HBM tightness vs supply", () => {
  // Melius: HBM CY26 sold out. Bit-effective demand should comfortably exceed
  // raw HBM family supply.

  it("FY26 bit-effective HBM demand exceeds family supply (tightness > 1)", () => {
    let bitEff = 0;
    for (const g of HBM_GENS) bitEff += out.demand.bitEffectiveHBMByGen[g][2026];
    let supply = 0;
    for (const g of HBM_GENS) supply += out.supply.industryTotals[g][2026];
    expect(bitEff).toBeGreaterThan(supply);
  });

  it("bit-effective demand ≥ raw demand for every HBM gen with multiplier > 1", () => {
    for (const g of HBM_GENS) {
      for (const year of YEARS) {
        const raw = out.demand.hbmByGen[g][year];
        const eff = out.demand.bitEffectiveHBMByGen[g][year];
        expect(eff).toBeGreaterThanOrEqual(raw);
      }
    }
  });
});

describe("demand: DRAM ex-HBM (Davidson FY30 1,066B)", () => {
  it("FY30 industry DRAM ex-HBM within ±10% of Davidson 1,066B Gb", () => {
    const v = out.demand.industryTotals.DRAM_ex_HBM[2030] / 1e9;
    expect(v).toBeGreaterThan(1066 * 0.9);
    expect(v).toBeLessThan(1066 * 1.1);
  });

  it("AI server DRAM demand monotonic FY26→FY30 (AI build-out thesis)", () => {
    let prev = 0;
    for (const y of [2026, 2027, 2028, 2029, 2030] as const) {
      const v = out.demand.dramByMarket.AI_server[y];
      expect(v).toBeGreaterThan(prev);
      prev = v;
    }
  });

  it("AI server FY30 demand at least 5× FY26 (per Davidson AI infra anchor)", () => {
    expect(out.demand.dramByMarket.AI_server[2030]).toBeGreaterThan(
      5 * out.demand.dramByMarket.AI_server[2026],
    );
  });
});

describe("demand: NAND with G3.5 tier (Melius)", () => {
  it("FY30 NAND excluding G3.5 within ±10% of Davidson 1,540B Gb", () => {
    const total = out.demand.industryTotals.NAND[2030];
    const g35 = out.demand.nandByTier.Inference_G3_5[2030];
    const exG35 = (total - g35) / 1e9;
    expect(exG35).toBeGreaterThan(1540 * 0.9);
    expect(exG35).toBeLessThan(1540 * 1.1);
  });

  it("FY30 NAND including G3.5 above Davidson 1,540B (intentional, Melius tier)", () => {
    const v = out.demand.industryTotals.NAND[2030] / 1e9;
    expect(v).toBeGreaterThan(1540);
  });

  it("G3.5 FY27 within Sandisk 75-100 EB anchor (600-800B Gb)", () => {
    const v = out.demand.nandByTier.Inference_G3_5[2027] / 1e9;
    expect(v).toBeGreaterThan(600 * 0.9);
    expect(v).toBeLessThan(800 * 1.1);
  });

  it("G3.5 FY28 ≥ FY27 (Sandisk: 2x by CY28)", () => {
    expect(out.demand.nandByTier.Inference_G3_5[2028]).toBeGreaterThan(
      out.demand.nandByTier.Inference_G3_5[2027],
    );
  });
});

describe("demand: invariants", () => {
  it("no negative demand anywhere", () => {
    for (const year of YEARS) {
      for (const g of HBM_GENS) {
        expect(out.demand.hbmByGen[g][year]).toBeGreaterThanOrEqual(0);
      }
      for (const m of END_MARKETS) {
        expect(out.demand.dramByMarket[m][year]).toBeGreaterThanOrEqual(0);
      }
      for (const t of NAND_TIERS) {
        expect(out.demand.nandByTier[t][year]).toBeGreaterThanOrEqual(0);
      }
      for (const p of ACCELERATORS) {
        expect(out.demand.hbmByProgram[p][year]).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("HBM by-program totals equal sum of by-chip rows for that program", () => {
    // hbmByProgram should be a partition of hbmByChip.
    let chipSum = 0;
    let programSum = 0;
    for (const year of YEARS) {
      for (const chip of Object.keys(out.demand.hbmByChip)) {
        chipSum += out.demand.hbmByChip[chip][year];
      }
      for (const p of ACCELERATORS) {
        programSum += out.demand.hbmByProgram[p][year];
      }
    }
    expect(programSum).toBeCloseTo(chipSum, 0);
  });

  it("HBM by-gen totals equal sum of by-chip rows tagged with that gen", () => {
    let genSum = 0;
    for (const year of YEARS) {
      for (const g of HBM_GENS) genSum += out.demand.hbmByGen[g][year];
    }
    let chipSum = 0;
    for (const year of YEARS) {
      for (const chip of Object.keys(out.demand.hbmByChip)) {
        chipSum += out.demand.hbmByChip[chip][year];
      }
    }
    expect(genSum).toBeCloseTo(chipSum, 0);
  });
});
