// Scenario presets. Phase A is supply-only so all four presets resolve to
// DEFAULT_INPUTS. Phases C/D extend with ASP/elasticity overrides.

import { DEFAULT_INPUTS } from "@/data/defaults";
import type { ModelInputs } from "@/lib/types";

export type ScenarioId =
  | "davidson-bull"
  | "base-consensus"
  | "cyclical-bear"
  | "custom";

export const PRESETS: Record<ScenarioId, () => ModelInputs> = {
  "davidson-bull": () => structuredClone(DEFAULT_INPUTS),
  "base-consensus": () => structuredClone(DEFAULT_INPUTS),
  "cyclical-bear": () => structuredClone(DEFAULT_INPUTS),
  custom: () => structuredClone(DEFAULT_INPUTS),
};
