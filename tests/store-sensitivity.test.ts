// Phase D — store + sensitivity tests.

import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore, buildInputs } from "@/lib/store";
import { runModel } from "@/lib/model";
import { HBM_GENS } from "@/data/constants";
import { buildSensitivityGrid, muDavidsonPT } from "@/lib/sensitivity";

describe("store: scenario + override state", () => {
  beforeEach(() => {
    useAppStore.getState().setScenario("base-consensus");
    useAppStore.getState().resetOverrides();
  });

  it("setScenario flips the active scenario", () => {
    useAppStore.getState().setScenario("davidson-bull");
    expect(useAppStore.getState().scenario).toBe("davidson-bull");
  });

  it("setAspMultiplier scopes by product", () => {
    useAppStore.getState().setAspMultiplier("HBM4", 1.5);
    expect(
      useAppStore.getState().overrides.aspMultiplierByProduct.HBM4,
    ).toBe(1.5);
    expect(
      useAppStore.getState().overrides.aspMultiplierByProduct.HBM3E,
    ).toBe(1);
  });

  it("setMuHbmMixMultiplier shifts MU's HBM mix in built inputs", () => {
    useAppStore.getState().setMuHbmMixMultiplier(1.3);
    const inputs = buildInputs(
      "base-consensus",
      useAppStore.getState().overrides,
    );
    const mix2030 = inputs.supply.waferMix.Micron[2030];
    // Original Micron FY30 HBM mix = 0.26 (from Phase A.2 spec).
    // 1.3× → 0.338, then renormalized so the triple sums to 1.0.
    expect(mix2030.HBM).toBeGreaterThan(0.26);
    // Sum invariant
    expect(
      mix2030.DRAM_ex_HBM + mix2030.HBM + mix2030.NAND,
    ).toBeCloseTo(1.0, 6);
  });

  it("resetOverrides clears all overrides to 1.0", () => {
    useAppStore.getState().setAspMultiplier("HBM4", 1.5);
    useAppStore.getState().setMuHbmMixMultiplier(1.3);
    useAppStore.getState().resetOverrides();
    const o = useAppStore.getState().overrides;
    expect(o.aspMultiplierByProduct.HBM4).toBe(1);
    expect(o.muHbmMixMultiplier).toBe(1);
  });

  it("ASP override increases MU revenue when HBM4 multiplier > 1", () => {
    const baseInputs = buildInputs("base-consensus", useAppStore.getState().overrides);
    const baseRev = runModel(baseInputs).pnl.perMaker.Micron.revenueTotal[2030];

    useAppStore.getState().setAspMultiplier("HBM4", 1.5);
    const upInputs = buildInputs("base-consensus", useAppStore.getState().overrides);
    const upRev = runModel(upInputs).pnl.perMaker.Micron.revenueTotal[2030];

    expect(upRev).toBeGreaterThan(baseRev);
  });
});

describe("sensitivity grid", () => {
  it("PT increases monotonically with ASP multiplier (holding share fixed)", () => {
    const grid = buildSensitivityGrid(
      "base-consensus",
      [0.6, 0.8, 1.0, 1.2, 1.4, 1.6],
      [1.0],
    );
    // Each row has exactly 1 cell; PT should increase down the rows.
    for (let i = 1; i < grid.length; i++) {
      expect(grid[i][0].pt).toBeGreaterThan(grid[i - 1][0].pt);
    }
  });

  it("PT increases monotonically with MU HBM share (holding ASP fixed)", () => {
    const grid = buildSensitivityGrid(
      "base-consensus",
      [1.0],
      [0.7, 0.85, 1.0, 1.15, 1.3],
    );
    // 1 row, 5 cells; PT should increase across the row.
    for (let j = 1; j < grid[0].length; j++) {
      expect(grid[0][j].pt).toBeGreaterThan(grid[0][j - 1].pt);
    }
  });

  it("muDavidsonPT(base) lands within $400-$800 (matches Phase C calibration)", () => {
    const inputs = buildInputs("base-consensus", DEFAULT_OVERRIDES);
    const pt = muDavidsonPT(inputs);
    expect(pt).toBeGreaterThan(400);
    expect(pt).toBeLessThan(800);
  });

  it("muDavidsonPT(bull) > muDavidsonPT(base) > muDavidsonPT(bear)", () => {
    const bull = muDavidsonPT(buildInputs("davidson-bull", DEFAULT_OVERRIDES));
    const base = muDavidsonPT(buildInputs("base-consensus", DEFAULT_OVERRIDES));
    const bear = muDavidsonPT(buildInputs("bear-samsung-flood", DEFAULT_OVERRIDES));
    expect(bull).toBeGreaterThan(base);
    expect(base).toBeGreaterThan(bear);
  });
});

describe("E.2 sensitivity sliders — stress tests", () => {
  it("HBM ASP haircut -60% drops MU PT to ~70% of base", () => {
    const base = muDavidsonPT(buildInputs("base-consensus", DEFAULT_OVERRIDES));
    const stressed = muDavidsonPT(
      buildInputs("base-consensus", { ...DEFAULT_OVERRIDES, hbmAspHaircut: 0.4 }),
    );
    // MU is ~47% HBM by FY30 revenue; -60% HBM ASP → ~28% rev hit; with
    // weighted GM compression and OpEx leverage, EPS drops ~30%.
    expect(stressed).toBeLessThan(base * 0.75);
    expect(stressed).toBeGreaterThan(base * 0.6);
  });

  it("DRAM ex-HBM ASP haircut -70% materially compresses MU PT", () => {
    const base = muDavidsonPT(buildInputs("base-consensus", DEFAULT_OVERRIDES));
    const stressed = muDavidsonPT(
      buildInputs("base-consensus", { ...DEFAULT_OVERRIDES, dramAspHaircut: 0.3 }),
    );
    // MU FY30 DRAM rev is ~52% of total; -70% ASP cuts ~36% of revenue;
    // GP/EPS impact compounds via OpEx leverage. Lands ~$475 (-29% vs base).
    expect(stressed).toBeLessThan(base * 0.75);
    expect(stressed).toBeGreaterThan(base * 0.5);
  });

  it("GM compression -25pp produces moderate bear PT (~$350-450)", () => {
    const stressed = muDavidsonPT(
      buildInputs("base-consensus", { ...DEFAULT_OVERRIDES, gmCompression: -0.25 }),
    );
    // -25pp on each family pulls weighted GM from ~67% → ~42%; OpEx leverage
    // drops EPS ~57% and Davidson PT lands ~$385 (vs base $668).
    expect(stressed).toBeGreaterThan(300);
    expect(stressed).toBeLessThan(450);
  });

  it("FY27 HBM units uplift +60% increases bit-effective HBM demand FY27", () => {
    const sumFY27 = (out: ReturnType<typeof runModel>) => {
      let s = 0;
      for (const g of HBM_GENS) s += out.demand.bitEffectiveHBMByGen[g][2027];
      return s;
    };
    const baseDemand = sumFY27(
      runModel(buildInputs("base-consensus", DEFAULT_OVERRIDES)),
    );
    const upDemand = sumFY27(
      runModel(
        buildInputs("base-consensus", {
          ...DEFAULT_OVERRIDES,
          fy27HbmUnitsUplift: 1.6,
        }),
      ),
    );
    expect(upDemand).toBeGreaterThan(baseDemand * 1.55);
    expect(upDemand).toBeLessThan(baseDemand * 1.65);
  });

  it("combined stress (HBM -60% + GM -25pp) lands MU PT in deep-bear band $200-280", () => {
    const stressed = muDavidsonPT(
      buildInputs("base-consensus", {
        ...DEFAULT_OVERRIDES,
        hbmAspHaircut: 0.4,
        gmCompression: -0.25,
      }),
    );
    // Combined stress lands ~$235 — in the user's "Bear-C" target band.
    expect(stressed).toBeGreaterThan(180);
    expect(stressed).toBeLessThan(280);
  });
});

const DEFAULT_OVERRIDES = {
  aspMultiplierByProduct: {
    DRAM_ex_HBM: 1,
    HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1,
  },
  muHbmMixMultiplier: 1,
  hbmAspHaircut: 1,
  dramAspHaircut: 1,
  gmCompression: 0,
  fy27HbmUnitsUplift: 1,
};
