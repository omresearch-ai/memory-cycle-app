// Phase F — probability-weighted Expected Value PT.
// EV = sum(confidence_i × PT_i) / sum(confidence_i) across non-custom scenarios.

import { runModel } from "@/lib/model";
import { buildInputs, type ConfidenceMap, type UIOverrides } from "@/lib/store";
import type { ScenarioId } from "@/lib/types";

const ALL: ScenarioId[] = [
  "davidson-bull",
  "melius-aggressive",
  "super-cycle",
  "base-consensus",
  "workbook-defaults",
  "sell-side-median",
  "bear-samsung-flood",
  "bear-china-overcap",
  "bear-ai-capex-pause",
  "bear-cyclical-crash",
  "bear-geopolitical",
  "pe-de-rate",
];

export interface EVResult {
  muEV: number;
  skEV: number;
  muByScenario: Record<ScenarioId, number>;
  skByScenario: Record<ScenarioId, number>;
  weightSum: number;
}

export function computeEV(
  confidence: ConfidenceMap,
  overrides: UIOverrides,
): EVResult {
  let muEV = 0,
    skEV = 0,
    weight = 0;
  const muByScenario = {} as Record<ScenarioId, number>;
  const skByScenario = {} as Record<ScenarioId, number>;
  for (const s of ALL) {
    const w = confidence[s] ?? 0;
    const out = runModel(buildInputs(s, overrides));
    const mu = out.valuation.byTicker.MU;
    const sk = out.valuation.byTicker.SK_Hynix;
    // Use Davidson PT for MU, UBS PT for SK Hynix (their canonical bull anchors).
    const muPT =
      mu?.results.find((r) => r.framework === "davidson_PE_FY30")?.pt ?? 0;
    const skPT =
      sk?.results.find((r) => r.framework === "ubs_PB_NTM")?.pt ?? 0;
    muByScenario[s] = muPT;
    skByScenario[s] = skPT;
    if (w > 0) {
      muEV += w * muPT;
      skEV += w * skPT;
      weight += w;
    }
  }
  if (weight > 0) {
    muEV /= weight;
    skEV /= weight;
  }
  return { muEV, skEV, muByScenario, skByScenario, weightSum: weight };
}
