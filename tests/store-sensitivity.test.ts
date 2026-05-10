// Phase D — store + sensitivity tests.

import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore, buildInputs } from "@/lib/store";
import { runModel } from "@/lib/model";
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
    const inputs = buildInputs("base-consensus", {
      aspMultiplierByProduct: {
        DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1,
      },
      muHbmMixMultiplier: 1,
    });
    const pt = muDavidsonPT(inputs);
    expect(pt).toBeGreaterThan(400);
    expect(pt).toBeLessThan(800);
  });

  it("muDavidsonPT(bull) > muDavidsonPT(base) > muDavidsonPT(bear)", () => {
    const overrides = {
      aspMultiplierByProduct: {
        DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1,
      },
      muHbmMixMultiplier: 1,
    };
    const bull = muDavidsonPT(buildInputs("davidson-bull", overrides));
    const base = muDavidsonPT(buildInputs("base-consensus", overrides));
    const bear = muDavidsonPT(buildInputs("bear-samsung-flood", overrides));
    expect(bull).toBeGreaterThan(base);
    expect(base).toBeGreaterThan(bear);
  });
});
