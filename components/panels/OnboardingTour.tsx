"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

// Phase N9 — lightweight onboarding tour. No react-joyride dep.
// 5 modal steps; persisted via localStorage.

const LS_KEY = "memory-cycle:onboarding_complete_v1";

interface Step {
  title: string;
  body: string;
}

const STEPS: Step[] = [
  {
    title: "Welcome",
    body: "Memory Cycle Model. MU + SK Hynix bottoms-up supply / demand / ASP / valuation. Click any scenario in the toolbar to switch the entire model.",
  },
  {
    title: "EV PT (Expected Value)",
    body: "Probability-weighted target across all 12 scenarios. Edit confidence sliders in the EV PT tab to recompute the headline number.",
  },
  {
    title: "Visualizations",
    body: "Tornado ranks the top sensitivity drivers; Waterfall decomposes scenario A → B by mechanism. Top 3 inputs explain ~50-70% of variance.",
  },
  {
    title: "Memo",
    body: "Auto-generated Markdown investment memo per ticker. Copy to clipboard or download .md. PDF / PPTX exports available from the toolbar.",
  },
  {
    title: "Snapshots",
    body: "Save your current state in the Collab tab. Share via URL fragment with team. Diff Viewer compares any two snapshots side-by-side.",
  },
];

export function OnboardingTour() {
  const [step, setStep] = useState(-1); // -1 = hidden

  useEffect(() => {
    try {
      const done = window.localStorage.getItem(LS_KEY);
      if (!done) setStep(0);
    } catch {
      // ignore
    }
  }, []);

  function complete() {
    try {
      window.localStorage.setItem(LS_KEY, "true");
    } catch {
      // ignore
    }
    setStep(-1);
  }

  function next() {
    if (step >= STEPS.length - 1) complete();
    else setStep(step + 1);
  }

  if (step < 0) return null;
  const s = STEPS[step];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-background border rounded-lg shadow-lg p-6 max-w-md w-full mx-4">
        <div className="text-xs uppercase font-mono text-muted-foreground mb-1">
          Tour {step + 1} / {STEPS.length}
        </div>
        <h3 className="text-lg font-semibold mb-2">{s.title}</h3>
        <p className="text-sm mb-4 text-muted-foreground">{s.body}</p>
        <div className="flex justify-between">
          <Button variant="ghost" size="sm" onClick={complete}>
            Skip tour
          </Button>
          <Button size="sm" onClick={next}>
            {step >= STEPS.length - 1 ? "Done" : "Next"}
          </Button>
        </div>
      </div>
    </div>
  );
}
