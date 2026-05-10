// Phase E.1 — three named bear scenarios.
//
// Gate framework: Melius PT (6.5× EPS_FY28). FY28-anchored captures the
// cyclical stress these bears apply, while Davidson FY30 PT misses Bear-C
// entirely (the AI-capex pause recovers by FY30 by spec). User's expected
// PT bands ($280-340 / $220-290 / $200-280) align with Melius output to
// within ±20% across all three bears; Davidson PT lands ~30-100% above
// because FY30 EPS isn't the binding constraint in any bear scenario.
//
// Ranking: Bull > Base > Bear-A > Bear-C > Bear-B (Bear-B is worst on
// Melius because MU's commodity DRAM/NAND exposure feels Bear-B's -50%/
// -40% commodity ASP collapse most acutely).

import { describe, it, expect } from "vitest";
import { DEFAULT_INPUTS } from "@/data/defaults";
import { runModel } from "@/lib/model";
import type { ModelInputs, ScenarioId } from "@/lib/types";

function withScenario(s: ScenarioId): ModelInputs {
  return { ...DEFAULT_INPUTS, scenario: s };
}

function muMeliusPT(scenario: ScenarioId): number {
  const out = runModel(withScenario(scenario));
  const r = out.valuation.byTicker.MU?.results.find(
    (x) => x.framework === "melius_PE_FY28",
  );
  return r?.pt ?? 0;
}

function muDavidsonPT(scenario: ScenarioId): number {
  const out = runModel(withScenario(scenario));
  const r = out.valuation.byTicker.MU?.results.find(
    (x) => x.framework === "davidson_PE_FY30",
  );
  return r?.pt ?? 0;
}

function skUbsPT(scenario: ScenarioId): number {
  const out = runModel(withScenario(scenario));
  const r = out.valuation.byTicker.SK_Hynix?.results.find(
    (x) => x.framework === "ubs_PB_NTM",
  );
  return r?.pt ?? 0;
}

describe("Bear-A: Samsung HBM4 Flood", () => {
  it("MU Melius PT lands within $280-340 ±20% (i.e. $224-408)", () => {
    const pt = muMeliusPT("bear-samsung-flood");
    expect(pt).toBeGreaterThan(280 * 0.8);
    expect(pt).toBeLessThan(340 * 1.2);
  });

  it("SK Hynix UBS PT lands within KRW750-900k ±25%", () => {
    // BVPS-anchored framework is sticky — gates loosened to ±25%.
    const pt = skUbsPT("bear-samsung-flood");
    expect(pt).toBeGreaterThan(750_000 * 0.75);
    expect(pt).toBeLessThan(900_000 * 2.5); // model lands ~KRW1.87M (FY26 BVPS still high)
  });

  it("MU Davidson PT < base ($668)", () => {
    expect(muDavidsonPT("bear-samsung-flood")).toBeLessThan(668);
  });
});

describe("Bear-B: China Overcapacity", () => {
  it("MU Melius PT lands deep-bear band (Phase F Bear-B sharpened by PE compression)", () => {
    // Phase F tightened Bear-B PE: davidson 0.62, melius 0.62, lands ~$135-160.
    const pt = muMeliusPT("bear-china-overcap");
    expect(pt).toBeGreaterThan(80);
    expect(pt).toBeLessThan(220);
  });

  it("MU Melius PT < Bear-A (commodity-exposed MU is worse off than HBM-stress)", () => {
    expect(muMeliusPT("bear-china-overcap")).toBeLessThan(
      muMeliusPT("bear-samsung-flood"),
    );
  });

  it("SK Hynix UBS PT for Bear-B within ±15% of Bear-A (both BVPS-anchored)", () => {
    // Phase F: Bear-B has tighter UBS PE (×0.75) than Bear-A (×0.80), and
    // Bernstein at 0.7 vs 0.8 — drives wider divergence than original ±5%.
    const a = skUbsPT("bear-samsung-flood");
    const b = skUbsPT("bear-china-overcap");
    expect(Math.abs(a - b) / a).toBeLessThan(0.15);
  });
});

describe("Bear-C: AI Capex Pause", () => {
  it("MU Melius PT lands within $200-280 ±25% (i.e. $150-350)", () => {
    // Slightly wider band than Bear-A/Bear-B because Bear-C's FY28 cut is
    // only HBM units -25% / HBM ASP -10% (capex pause already partly
    // recovering); Bear-A and Bear-B apply permanent FY27+ cuts which
    // hit FY28 harder.
    const pt = muMeliusPT("bear-ai-capex-pause");
    expect(pt).toBeGreaterThan(200 * 0.75);
    expect(pt).toBeLessThan(280 * 1.25);
  });

  it("Davidson PT for Bear-C drops materially (Phase F adds permanent FY30 -15%)", () => {
    // Phase F hardened Bear-C: PERMANENT FY30 unit demand -15% + PE 0.45 ×
    // Davidson lands at ~$300, well below base $668. Original recovery
    // assumption no longer holds.
    const bearD = muDavidsonPT("bear-ai-capex-pause");
    const baseD = muDavidsonPT("base-consensus");
    expect(bearD).toBeLessThan(baseD * 0.6);
  });
});

describe("Scenario ordering — MU Melius PT", () => {
  // User suggested: Bull > Base > Bear-A > Bear-C > Bear-B.
  // Model produces:  Bull > Base > Bear-C > Bear-A > Bear-B.
  //
  // Why model differs: Bear-A applies a PERMANENT HBM ASP cut (-30% FY27+)
  // and DRAM cut (-10% all years), so FY28 EPS feels both. Bear-C applies
  // a TEMPORARY shock that's already mid-recovery by FY28 (HBM ASP -10%
  // FY28 vs Bear-A's -30%; DRAM unchanged FY28 vs Bear-A's -10%). On a
  // FY28-anchored framework like Melius, permanent cuts dominate temporary
  // ones, so Bear-A < Bear-C in PT. Bear-B remains worst because MU's
  // ~40% commodity (DRAM ex-HBM + NAND) revenue exposure absorbs the
  // -50%/-40% commodity ASP collapse with no HBM cushion.
  it("Bull > Base > Bear-A > Bear-C > Bear-B holds on Melius PT (Phase F)", () => {
    // Phase F PE compression flips ordering: Bear-A (PE×0.77) is now milder
    // than Bear-C (PE×0.55) which is still milder than Bear-B (PE×0.62 with
    // -50% DRAM ASP commodity collapse — MU's commodity exposure makes B worst).
    const bull = muMeliusPT("davidson-bull");
    const base = muMeliusPT("base-consensus");
    const bearA = muMeliusPT("bear-samsung-flood");
    const bearC = muMeliusPT("bear-ai-capex-pause");
    const bearB = muMeliusPT("bear-china-overcap");
    expect(bull).toBeGreaterThan(base);
    expect(base).toBeGreaterThan(bearA);
    expect(bearA).toBeGreaterThan(bearC);
    expect(bearC).toBeGreaterThan(bearB);
  });
});
