// Top-level model wiring. Each phase wires the next stage in here.

import type { ModelInputs, ModelOutputs } from "@/lib/types";
import { supplyModel } from "./supply";
import { demandModel } from "./demand";
import { balanceModel } from "./balance";
import { aspModel } from "./asp";
import { pnlModel } from "./pnl";
import { valuationModel } from "./valuation";
import { applyScenario } from "@/data/presets";

export function runModel(inputs: ModelInputs): ModelOutputs {
  // Apply scenario transform — bull/base/bear may shift ASPs and GMs.
  const scoped = applyScenario(inputs);

  const supply = supplyModel(scoped.supply);
  const demand = demandModel(scoped.demand);
  const balance = balanceModel(supply, demand, scoped.demand);
  const asp = aspModel(scoped.pnl);
  const pnl = pnlModel(supply, asp, scoped.pnl);
  const valuation = valuationModel(
    pnl,
    scoped.pnl.valuationRefs,
    scoped.pnl.fx.krwPerUsd,
    scoped.pnl.peMultipliers,
  );

  return { supply, demand, balance, asp, pnl, valuation };
}

export { supplyModel, hbmFamilyTotal } from "./supply";
export { demandModel, hbmFamilyDemand } from "./demand";
export { balanceModel } from "./balance";
export { aspModel } from "./asp";
export { pnlModel } from "./pnl";
export { valuationModel } from "./valuation";
