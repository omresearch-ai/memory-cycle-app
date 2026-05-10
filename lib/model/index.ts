// Top-level model wiring. Each phase wires the next stage in here.

import type { ModelInputs, ModelOutputs } from "@/lib/types";
import { supplyModel } from "./supply";
import { demandModel } from "./demand";

export function runModel(inputs: ModelInputs): ModelOutputs {
  const supply = supplyModel(inputs.supply);
  const demand = demandModel(inputs.demand);
  return { supply, demand };
}

export { supplyModel, hbmFamilyTotal } from "./supply";
export { demandModel, hbmFamilyDemand } from "./demand";
