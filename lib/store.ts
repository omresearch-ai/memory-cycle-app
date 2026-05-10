// Zustand store. Wraps DEFAULT_INPUTS and exposes derived outputs through
// useOutputs(). The store is intentionally thin in Phase A — UI lands in
// Phase D and will hang panels off this same selector surface.

import { create } from "zustand";
import { DEFAULT_INPUTS } from "@/data/defaults";
import type { ModelInputs, ModelOutputs } from "@/lib/types";
import { runModel } from "@/lib/model";

interface ScenarioToolbar {
  scenario: "davidson-bull" | "base-consensus" | "cyclical-bear" | "custom";
}

interface AppState {
  inputs: ModelInputs;
  toolbar: ScenarioToolbar;
  setInputs: (next: ModelInputs) => void;
  resetInputs: () => void;
  setScenario: (s: ScenarioToolbar["scenario"]) => void;
}

export const useAppStore = create<AppState>((set) => ({
  inputs: DEFAULT_INPUTS,
  toolbar: { scenario: "base-consensus" },
  setInputs: (next) => set({ inputs: next }),
  resetInputs: () => set({ inputs: DEFAULT_INPUTS }),
  setScenario: (scenario) => set({ toolbar: { scenario } }),
}));

export function useOutputs(): ModelOutputs {
  const inputs = useAppStore((s) => s.inputs);
  return runModel(inputs);
}

export function useScenarioToolbar() {
  return useAppStore((s) => s.toolbar);
}
