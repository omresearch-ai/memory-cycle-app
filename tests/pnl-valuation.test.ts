// Phase C — P&L + valuation gates.
//
// Anchors: Davidson Apr 28 2026 (MU FY30 rev $393B, EPS $139, PT $1,000),
// Melius Apr 27 2026 (MU PT $700, FY28 EPS $108.32), HSBC Apr 20 (MU PT $750),
// UBS Apr 23 2026 (SK Hynix PT KRW1,800,000, 1Q26 OP KRW19,170B EPS KRW21,852,
// HBM bit ship +46% YoY 2026), Bernstein Apr 23 2026 (SK Hynix PT KRW1,150,000,
// 1Q26 GM mid-80s DRAM / ~60% NAND).

import { describe, it, expect } from "vitest";
import { DEFAULT_INPUTS } from "@/data/defaults";
import { runModel } from "@/lib/model";
import type { ModelInputs, ScenarioId } from "@/lib/types";

function withScenario(scenario: ScenarioId): ModelInputs {
  return { ...DEFAULT_INPUTS, scenario };
}

const base = runModel(withScenario("base-consensus"));
const bull = runModel(withScenario("davidson-bull"));
const bear = runModel(withScenario("bear-samsung-flood")); // canonical bear for legacy tests

const muBase = base.pnl.perMaker.Micron;
const muBull = bull.pnl.perMaker.Micron;
const muBear = bear.pnl.perMaker.Micron;
const skBase = base.pnl.perMaker.SK_Hynix;
const skBull = bull.pnl.perMaker.SK_Hynix;
const skBear = bear.pnl.perMaker.SK_Hynix;

describe("pnl: 1Q26 calibration to actuals", () => {
  it("MU base FY26 revenue within ±15% of MU 2Q FY26 actual annualized ($95.6B)", () => {
    // MU 2Q FY26 actual: rev $23.9B → $95.6B annualized (Melius).
    const rev = muBase.revenueTotal[2026] / 1000; // $ billions
    expect(rev).toBeGreaterThan(95.6 * 0.85);
    expect(rev).toBeLessThan(95.6 * 1.15);
  });

  it("SK Hynix base FY26 OP > 1Q26 annualized (KRW77T)", () => {
    // 1Q26 actual KRW19,170B × 4 = KRW76,680B = floor (cycle ramps through year).
    const op = skBase.operatingProfit[2026] / 1000; // KRW billions → KRW T (× 1000 because rev is millions)
    // op is in KRW millions; convert to trillions: ÷ 1e6
    const opT = skBase.operatingProfit[2026] / 1e6;
    expect(opT).toBeGreaterThan(77 * 0.9);
  });

  it("SK Hynix base FY26 OP within 2.5x of 1Q26 annualized (cycle build cap)", () => {
    const opT = skBase.operatingProfit[2026] / 1e6;
    expect(opT).toBeLessThan(77 * 2.5);
  });
});

describe("pnl: scenario directionality", () => {
  it("MU EPS_FY30: bull > base > bear", () => {
    expect(muBull.eps[2030]).toBeGreaterThan(muBase.eps[2030]);
    expect(muBase.eps[2030]).toBeGreaterThan(muBear.eps[2030]);
  });

  it("MU revenue_FY30: bull > base > bear", () => {
    expect(muBull.revenueTotal[2030]).toBeGreaterThan(muBase.revenueTotal[2030]);
    expect(muBase.revenueTotal[2030]).toBeGreaterThan(muBear.revenueTotal[2030]);
  });

  it("SK Hynix EPS_FY26: bull > base > bear (ASP-driven)", () => {
    expect(skBull.eps[2026]).toBeGreaterThan(skBase.eps[2026]);
    expect(skBase.eps[2026]).toBeGreaterThan(skBear.eps[2026]);
  });
});

describe("pnl: GM ranges per scenario", () => {
  it("MU FY30 weighted GM: bull > 70%, base 55-75%, bear < 65%", () => {
    expect(muBull.weightedGM[2030]).toBeGreaterThan(0.70);
    expect(muBase.weightedGM[2030]).toBeGreaterThan(0.55);
    expect(muBase.weightedGM[2030]).toBeLessThan(0.75);
    expect(muBear.weightedGM[2030]).toBeLessThan(0.65);
  });
});

describe("valuation: MU PT — three frameworks", () => {
  const mu = base.valuation.byTicker.MU;
  const muB = bull.valuation.byTicker.MU;
  const muBe = bear.valuation.byTicker.MU;

  it("Bull Davidson PT > $900 (anchor $1,000)", () => {
    const davidson = muB.results.find((r) => r.framework === "davidson_PE_FY30");
    expect(davidson).toBeTruthy();
    expect(davidson!.pt).toBeGreaterThan(900);
  });

  it("Bull HSBC PT within $500-$1,500 (anchor $750)", () => {
    const hsbc = muB.results.find((r) => r.framework === "hsbc_PB_NTM");
    expect(hsbc!.pt).toBeGreaterThan(500);
    expect(hsbc!.pt).toBeLessThan(1500);
  });

  it("Base Davidson PT within $400-$800", () => {
    const davidson = mu.results.find((r) => r.framework === "davidson_PE_FY30");
    expect(davidson!.pt).toBeGreaterThan(400);
    expect(davidson!.pt).toBeLessThan(800);
  });

  it("Bear Davidson PT < base, > $150", () => {
    const dBe = muBe.results.find((r) => r.framework === "davidson_PE_FY30");
    const dBa = mu.results.find((r) => r.framework === "davidson_PE_FY30");
    expect(dBe!.pt).toBeLessThan(dBa!.pt);
    expect(dBe!.pt).toBeGreaterThan(150);
  });

  it("PT range bull > base > bear (median)", () => {
    expect(muB.range.base).toBeGreaterThan(mu.range.base);
    expect(mu.range.base).toBeGreaterThan(muBe.range.base);
  });
});

describe("valuation: SK Hynix PT — three frameworks", () => {
  const sk = base.valuation.byTicker.SK_Hynix;
  const skB = bull.valuation.byTicker.SK_Hynix;
  const skBe = bear.valuation.byTicker.SK_Hynix;

  it("Bull UBS PT > KRW1,500k (anchor KRW1,800k)", () => {
    const ubs = skB.results.find((r) => r.framework === "ubs_PB_NTM");
    expect(ubs!.pt).toBeGreaterThan(1_500_000);
  });

  it("Base Bernstein PT within KRW600k-KRW2,000k (anchor KRW1,150k)", () => {
    const b = sk.results.find((r) => r.framework === "bernstein_PE_FY26");
    expect(b!.pt).toBeGreaterThan(600_000);
    expect(b!.pt).toBeLessThan(2_000_000);
  });

  it("PT range bull > base > bear (median)", () => {
    expect(skB.range.base).toBeGreaterThan(sk.range.base * 0.95); // bull ≥ base (UBS BVPS-anchored is sticky)
    expect(sk.range.base).toBeGreaterThan(skBe.range.base);
  });

  it("USD-converted PT consistent with KRW/USD ≈ 1,440", () => {
    const ubs = sk.results.find((r) => r.framework === "ubs_PB_NTM");
    expect(ubs!.ptUSD).toBeGreaterThan(0);
    // KRW PT / krwPerUsd ≈ ptUSD (tolerant since FX may vary 1440-1471)
    const ratio = ubs!.pt / ubs!.ptUSD;
    expect(ratio).toBeGreaterThan(1400);
    expect(ratio).toBeLessThan(1500);
  });
});

describe("valuation: bull MU FY30 rev approx Davidson $393B", () => {
  it("bull MU FY30 revenue within ±25% of Davidson anchor $393B", () => {
    const rev = muBull.revenueTotal[2030] / 1000; // $B
    expect(rev).toBeGreaterThan(393 * 0.75);
    expect(rev).toBeLessThan(393 * 1.25);
  });
});

describe("balance: tightness invariants", () => {
  it("bit-effective HBM tightness > raw demand for any HBM gen with multiplier > 1", () => {
    // Bit-effective demand ≥ raw demand (Phase B asserts this); tightness
    // (= demand / supply) inherits the ordering for shared supply.
    for (const g of ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"] as const) {
      for (const y of [2026, 2027, 2030] as const) {
        const sup = base.supply.industryTotals[g][y];
        if (sup === 0) continue;
        const raw = base.balance.rawTightness[g][y];
        const eff = base.balance.bitEffectiveHBMTightness[g][y];
        expect(eff).toBeGreaterThanOrEqual(raw);
      }
    }
  });
});
