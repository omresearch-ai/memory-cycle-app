// Phase H — Monte Carlo + stress tests.

import { describe, it, expect } from "vitest";
import { runMonteCarlo, STRESS_TESTS } from "@/lib/montecarlo";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";

const O = {
  aspMultiplierByProduct: { DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1 },
  muHbmMixMultiplier: 1, hbmAspHaircut: 1, dramAspHaircut: 1, gmCompression: 0, fy27HbmUnitsUplift: 1,
  peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
};

describe("Phase H — Monte Carlo", () => {
  it("100-iter run is deterministic with seed=1234", () => {
    const r1 = runMonteCarlo({ iterations: 100, seed: 1234 });
    const r2 = runMonteCarlo({ iterations: 100, seed: 1234 });
    expect(r1.stats.mu.p50).toBeCloseTo(r2.stats.mu.p50, 4);
    expect(r1.stats.sk.p50).toBeCloseTo(r2.stats.sk.p50, 0);
  });

  it("100 iters: median MU PT lands $400-$900 (between bull and bear)", () => {
    const r = runMonteCarlo({ iterations: 100, seed: 1234 });
    expect(r.stats.mu.p50).toBeGreaterThan(400);
    expect(r.stats.mu.p50).toBeLessThan(900);
  });

  it("MU and SK Hynix correlated (rho > 0.5)", () => {
    const r = runMonteCarlo({ iterations: 200, seed: 42 });
    expect(r.stats.correlation).toBeGreaterThan(0.5);
  });

  it("p5 < p50 < p95 by construction", () => {
    const r = runMonteCarlo({ iterations: 200, seed: 7 });
    expect(r.stats.mu.p5).toBeLessThan(r.stats.mu.p50);
    expect(r.stats.mu.p50).toBeLessThan(r.stats.mu.p95);
  });

  it("P(MU > current price $757) > 30% under default distributions", () => {
    // Threshold raised: current MU price is now $757 (up from $130 anchor).
    // Default base + dispersion lands ~50-70% above current.
    const r = runMonteCarlo({ iterations: 500, seed: 1 });
    expect(r.stats.probMuOverCurrent).toBeGreaterThan(0.30);
  });

  it("performance: 500 iterations in <5 seconds", () => {
    const t0 = performance.now();
    runMonteCarlo({ iterations: 500, seed: 99 });
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(5000);
  });
});

describe("Phase H — Stress tests", () => {
  it("8 stress tests defined", () => {
    expect(STRESS_TESTS.length).toBe(8);
  });

  it("Samsung wins NVDA stress moves MU PT downward (MU HBM share -20%)", () => {
    // Use samsung-nvda-win because it cuts MU's HBM share via mix multiplier,
    // which propagates to FY30 supply and Davidson PT.
    const before = runModel(buildInputs("base-consensus", O));
    const t = STRESS_TESTS.find((s) => s.id === "samsung-nvda-win")!;
    const after = runModel(buildInputs("base-consensus", t.apply(O)));
    const beforePT = before.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    const afterPT = after.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    expect(afterPT).toBeLessThan(beforePT);
  });

  it("NVDA Rubin cut moves MU Melius PT downward (FY28-anchored)", () => {
    // FY27 unit shock affects FY28 Melius PT, not FY30 Davidson PT.
    const before = runModel(buildInputs("base-consensus", O));
    const t = STRESS_TESTS.find((s) => s.id === "nvda-rubin-cut")!;
    const after = runModel(buildInputs("base-consensus", t.apply(O)));
    const beforePT = before.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "melius_PE_FY28",
    )?.pt ?? 0;
    const afterPT = after.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "melius_PE_FY28",
    )?.pt ?? 0;
    expect(afterPT).toBeLessThan(beforePT);
  });

  it("Yong-in fab delay moves MU PT upward (HBM tightness premium)", () => {
    const before = runModel(buildInputs("base-consensus", O));
    const t = STRESS_TESTS.find((s) => s.id === "yongin-fab-delay")!;
    const after = runModel(buildInputs("base-consensus", t.apply(O)));
    const beforePT = before.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    const afterPT = after.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    expect(afterPT).toBeGreaterThan(beforePT);
  });
});
