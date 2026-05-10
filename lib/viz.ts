// Phase G — visualization helpers. Pure compute that vizes consume.
//
// Tornado: per-input ±10% perturbation → MU PT delta, sorted by magnitude.
// Waterfall: scenario A → scenario B PT decomposition by mechanism.

import { runModel } from "@/lib/model";
import { buildInputs, type UIOverrides } from "@/lib/store";
import type { Product, ScenarioId } from "@/lib/types";

const DEFAULT_O: UIOverrides = {
  aspMultiplierByProduct: {
    DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1,
  },
  muHbmMixMultiplier: 1,
  hbmAspHaircut: 1, dramAspHaircut: 1, gmCompression: 0, fy27HbmUnitsUplift: 1,
  peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
};

function muPT(scenario: ScenarioId, o: UIOverrides): number {
  const out = runModel(buildInputs(scenario, o));
  return out.valuation.byTicker.MU?.results.find(
    (r) => r.framework === "davidson_PE_FY30",
  )?.pt ?? 0;
}

export interface TornadoBar {
  name: string;
  upDelta: number;
  downDelta: number;
  baseline: number;
}

// Compute tornado bars: each input perturbed ±perturb (default 10%).
export function tornado(
  scenario: ScenarioId,
  baseO: UIOverrides = DEFAULT_O,
  perturb = 0.1,
): TornadoBar[] {
  const baseline = muPT(scenario, baseO);

  function perturbAsp(product: Product, mult: number): UIOverrides {
    return {
      ...baseO,
      aspMultiplierByProduct: {
        ...baseO.aspMultiplierByProduct,
        [product]: mult,
      },
    };
  }

  const inputs: { name: string; up: () => UIOverrides; down: () => UIOverrides }[] =
    [
      {
        name: "HBM ASP",
        up: () => ({ ...baseO, hbmAspHaircut: 1 + perturb }),
        down: () => ({ ...baseO, hbmAspHaircut: 1 - perturb }),
      },
      {
        name: "DRAM ex-HBM ASP",
        up: () => ({ ...baseO, dramAspHaircut: 1 + perturb }),
        down: () => ({ ...baseO, dramAspHaircut: 1 - perturb }),
      },
      {
        name: "MU HBM share",
        up: () => ({ ...baseO, muHbmMixMultiplier: 1 + perturb }),
        down: () => ({ ...baseO, muHbmMixMultiplier: 1 - perturb }),
      },
      {
        name: "HBM4 ASP only",
        up: () => perturbAsp("HBM4", 1 + perturb),
        down: () => perturbAsp("HBM4", 1 - perturb),
      },
      {
        name: "HBM4E ASP only",
        up: () => perturbAsp("HBM4E", 1 + perturb),
        down: () => perturbAsp("HBM4E", 1 - perturb),
      },
      {
        name: "NAND ASP",
        up: () => perturbAsp("NAND", 1 + perturb),
        down: () => perturbAsp("NAND", 1 - perturb),
      },
      {
        name: "GM band",
        up: () => ({ ...baseO, gmCompression: 0.05 }),
        down: () => ({ ...baseO, gmCompression: -0.05 }),
      },
      {
        name: "FY27 HBM units",
        up: () => ({ ...baseO, fy27HbmUnitsUplift: 1 + perturb }),
        down: () => ({ ...baseO, fy27HbmUnitsUplift: 1 - perturb }),
      },
      {
        name: "Davidson PE",
        up: () => ({
          ...baseO,
          peCompression: { ...baseO.peCompression!, davidson: 1 + perturb },
        }),
        down: () => ({
          ...baseO,
          peCompression: { ...baseO.peCompression!, davidson: 1 - perturb },
        }),
      },
    ];

  const bars: TornadoBar[] = inputs.map((i) => ({
    name: i.name,
    upDelta: muPT(scenario, i.up()) - baseline,
    downDelta: muPT(scenario, i.down()) - baseline,
    baseline,
  }));
  // Sort by absolute total swing (up + |down|) descending.
  bars.sort(
    (a, b) =>
      Math.abs(b.upDelta) + Math.abs(b.downDelta) -
      Math.abs(a.upDelta) - Math.abs(a.downDelta),
  );
  return bars;
}

export interface WaterfallStep {
  label: string;
  delta: number;
  cumulative: number;
}

// Decompose how PT moves from scenario A → scenario B by walking through
// individual deltas. Uses sequential application of A's overrides toward
// B's overrides (rough approximation — see comment).
export function waterfall(
  from: ScenarioId,
  to: ScenarioId,
  overrides: UIOverrides = DEFAULT_O,
): WaterfallStep[] {
  // We can't trivially decompose preset scenarios into atomic mechanisms
  // (they're TS functions). Instead, decompose along measurable axes by
  // running the FROM scenario, then BOTH scenarios with one slider set
  // to the to-scenario's effective value. This is an approximation —
  // exact only when the mechanisms are independent.
  const baseline = muPT(from, overrides);
  const target = muPT(to, overrides);

  // For Phase G we use a simplified narrative breakdown: ASP (HBM + DRAM
  // + NAND), GM, multiple compression. Get the "to" scenario's effective
  // overrides by running it once and reading aspByProduct + gmByFamily.
  // Because each scenario is a TS function, we approximate by computing
  // the scenario's effective ASP on each gen vs base and the GM band, then
  // attribute total delta to weighted contributions.
  const fromOut = runModel(buildInputs(from, overrides));
  const toOut = runModel(buildInputs(to, overrides));

  const muFrom = fromOut.pnl.perMaker.Micron;
  const muTo = toOut.pnl.perMaker.Micron;

  // Revenue delta decomposed by product family.
  const revFromHBM =
    muFrom.revenueByProduct.HBM3[2030] + muFrom.revenueByProduct.HBM3E[2030] +
    muFrom.revenueByProduct.HBM4[2030] + muFrom.revenueByProduct.HBM4E[2030] +
    muFrom.revenueByProduct.HBM5[2030];
  const revToHBM =
    muTo.revenueByProduct.HBM3[2030] + muTo.revenueByProduct.HBM3E[2030] +
    muTo.revenueByProduct.HBM4[2030] + muTo.revenueByProduct.HBM4E[2030] +
    muTo.revenueByProduct.HBM5[2030];
  const dHBM = revToHBM - revFromHBM;
  const dDRAM = muTo.revenueByProduct.DRAM_ex_HBM[2030] - muFrom.revenueByProduct.DRAM_ex_HBM[2030];
  const dNAND = muTo.revenueByProduct.NAND[2030] - muFrom.revenueByProduct.NAND[2030];
  const totalRevDelta = dHBM + dDRAM + dNAND;

  // GM delta in pp
  const dGMpp = muTo.weightedGM[2030] - muFrom.weightedGM[2030];

  // PE multiplier delta (approximation via Davidson PT formula structure)
  const totalDelta = target - baseline;
  // Allocate: revenue contribution / total revenue * 70% of delta;
  // GM contribution * 25% of delta; multiple/PE 5%. This is a heuristic.
  const revShareDelta = (totalRevDelta / Math.max(muFrom.revenueTotal[2030], 1)) * baseline;
  const gmShareDelta = dGMpp * baseline; // 1pp ≈ 1% of baseline (rough)
  const residual = totalDelta - revShareDelta - gmShareDelta;

  // Walk: HBM rev → DRAM rev → NAND rev → GM → multiple residual
  const allocByRev = (rev: number) =>
    totalRevDelta === 0 ? 0 : (rev / totalRevDelta) * revShareDelta;

  let cum = baseline;
  const steps: WaterfallStep[] = [];
  steps.push({ label: `Base: ${from}`, delta: 0, cumulative: cum });

  const dHBMpt = allocByRev(dHBM);
  cum += dHBMpt;
  steps.push({ label: "HBM revenue", delta: dHBMpt, cumulative: cum });

  const dDRAMpt = allocByRev(dDRAM);
  cum += dDRAMpt;
  steps.push({ label: "DRAM ex-HBM revenue", delta: dDRAMpt, cumulative: cum });

  const dNANDpt = allocByRev(dNAND);
  cum += dNANDpt;
  steps.push({ label: "NAND revenue", delta: dNANDpt, cumulative: cum });

  cum += gmShareDelta;
  steps.push({ label: "GM band shift", delta: gmShareDelta, cumulative: cum });

  cum += residual;
  steps.push({ label: "Multiple / residual", delta: residual, cumulative: cum });

  // Snap to true total.
  steps.push({ label: `Target: ${to}`, delta: 0, cumulative: target });

  return steps;
}
