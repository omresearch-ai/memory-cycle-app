// Top-level model wiring. Each phase wires the next stage in here.

import type { ModelInputs, ModelOutputs } from "@/lib/types";
import { supplyModel } from "./supply";

export function runModel(inputs: ModelInputs): ModelOutputs {
  const supply = supplyModel(inputs.supply);
  return { supply };
}

export { supplyModel, hbmFamilyTotal } from "./supply";
