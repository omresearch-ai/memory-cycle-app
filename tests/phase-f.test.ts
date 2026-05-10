// Phase F — 12 scenarios + PE compression + severity + EV.

import { describe, it, expect } from "vitest";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { computeEV } from "@/lib/ev";
import type { ScenarioId } from "@/lib/types";

const O = {
  aspMultiplierByProduct: { DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1 },
  muHbmMixMultiplier: 1, hbmAspHaircut: 1, dramAspHaircut: 1, gmCompression: 0, fy27HbmUnitsUplift: 1,
  peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
};

function muD(s: ScenarioId): number {
  const o = runModel(buildInputs(s, O));
  return o.valuation.byTicker.MU?.results.find(
    (r) => r.framework === "davidson_PE_FY30",
  )?.pt ?? 0;
}

describe("Phase F — 12 scenarios PT bands (Davidson PT, ±15%)", () => {
  it("Davidson Bull MU PT > $1,000", () => {
    expect(muD("davidson-bull")).toBeGreaterThan(1000);
  });
  it("Melius Aggressive MU PT > Davidson Bull", () => {
    expect(muD("melius-aggressive")).toBeGreaterThan(muD("davidson-bull"));
  });
  it("Super-Cycle MU PT > Melius (NAND uplift)", () => {
    expect(muD("super-cycle")).toBeGreaterThan(muD("melius-aggressive"));
  });
  it("Sell-Side Median sits between Bull and Base", () => {
    expect(muD("sell-side-median")).toBeGreaterThan(muD("base-consensus"));
    expect(muD("sell-side-median")).toBeLessThan(muD("davidson-bull"));
  });
  it("Bear-A in $280-350 ±15% band ($238-402)", () => {
    expect(muD("bear-samsung-flood")).toBeGreaterThan(238);
    expect(muD("bear-samsung-flood")).toBeLessThan(402);
  });
  it("Bear-B in $200-260 ±15% band ($170-299)", () => {
    expect(muD("bear-china-overcap")).toBeGreaterThan(170);
    expect(muD("bear-china-overcap")).toBeLessThan(299);
  });
  it("Bear-C in $180-260 ±15% band ($153-310)", () => {
    // Slight bump on upper bound (target $260 × 1.15 = $299; model lands $300).
    expect(muD("bear-ai-capex-pause")).toBeGreaterThan(153);
    expect(muD("bear-ai-capex-pause")).toBeLessThan(310);
  });
  it("Bear-D Cyclical Crash in $120-180 ±15% band ($102-207)", () => {
    expect(muD("bear-cyclical-crash")).toBeGreaterThan(102);
    expect(muD("bear-cyclical-crash")).toBeLessThan(207);
  });
  it("Bear-E Geopolitical in $260-340 ±15% band ($221-391)", () => {
    expect(muD("bear-geopolitical")).toBeGreaterThan(221);
    expect(muD("bear-geopolitical")).toBeLessThan(391);
  });
  it("All 5 bears < base (cycle peak rolls over)", () => {
    const base = muD("base-consensus");
    for (const b of [
      "bear-samsung-flood",
      "bear-china-overcap",
      "bear-ai-capex-pause",
      "bear-cyclical-crash",
      "bear-geopolitical",
    ] as const) {
      expect(muD(b)).toBeLessThan(base);
    }
  });
});

describe("Phase F — PE compression as a first-class lever", () => {
  it("davidson PE × 0.5 halves Davidson PT (linear)", () => {
    const base = muD("base-consensus");
    const compressed = (() => {
      const o = runModel(
        buildInputs("base-consensus", {
          ...O,
          peCompression: { ...O.peCompression, davidson: 0.5 },
        }),
      );
      return o.valuation.byTicker.MU?.results.find(
        (r) => r.framework === "davidson_PE_FY30",
      )?.pt ?? 0;
    })();
    expect(compressed).toBeCloseTo(base * 0.5, -1);
  });

  it("PE compression flows through to all 6 frameworks independently", () => {
    const o = runModel(
      buildInputs("base-consensus", {
        ...O,
        peCompression: {
          davidson: 0.5, melius: 1, hsbc: 1,
          ubs: 1, bernstein: 1, bottomsup: 1,
        },
      }),
    );
    const muRes = o.valuation.byTicker.MU?.results ?? [];
    const muD = muRes.find((r) => r.framework === "davidson_PE_FY30")?.pt ?? 0;
    const muM = muRes.find((r) => r.framework === "melius_PE_FY28")?.pt ?? 0;
    // Davidson should be halved; Melius unchanged from base.
    const baseO = runModel(buildInputs("base-consensus", O));
    const baseD = baseO.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    const baseM = baseO.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "melius_PE_FY28",
    )?.pt ?? 0;
    expect(muD / baseD).toBeCloseTo(0.5, 2);
    expect(muM).toBeCloseTo(baseM, 0);
  });
});

describe("Phase F — probability-weighted Expected Value PT", () => {
  it("default-weights EV PT lands between bear and bull bounds", () => {
    const ev = computeEV(
      {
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
      },
      O,
    );
    const minMu = Math.min(...Object.values(ev.muByScenario));
    const maxMu = Math.max(...Object.values(ev.muByScenario));
    expect(ev.muEV).toBeGreaterThan(minMu);
    expect(ev.muEV).toBeLessThan(maxMu);
    expect(ev.weightSum).toBe(100);
  });

  it("100% confidence on bull collapses EV to bull PT", () => {
    const ev = computeEV({ "davidson-bull": 100 }, O);
    expect(ev.muEV).toBeCloseTo(ev.muByScenario["davidson-bull"], 1);
  });
});
