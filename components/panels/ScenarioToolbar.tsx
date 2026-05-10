"use client";

import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { ScenarioId } from "@/lib/types";

const OPTIONS: { id: ScenarioId; label: string; subtitle: string }[] = [
  { id: "davidson-bull", label: "Davidson bull", subtitle: "MU $1,000+" },
  { id: "base-consensus", label: "Base", subtitle: "Consensus" },
  { id: "cyclical-bear", label: "Cyclical bear", subtitle: "LTAs break" },
];

export function ScenarioToolbar() {
  const scenario = useAppStore((s) => s.scenario);
  const setScenario = useAppStore((s) => s.setScenario);
  const resetOverrides = useAppStore((s) => s.resetOverrides);

  return (
    <div className="flex flex-wrap items-center gap-2 border-b pb-3">
      <span className="text-xs font-medium text-muted-foreground mr-2">
        Scenario
      </span>
      {OPTIONS.map((o) => (
        <Button
          key={o.id}
          variant={scenario === o.id ? "default" : "outline"}
          size="sm"
          onClick={() => setScenario(o.id)}
          className={cn(
            "flex flex-col h-auto py-1.5 px-3 leading-tight items-start",
          )}
        >
          <span>{o.label}</span>
          <span className="text-[10px] opacity-70 font-normal">
            {o.subtitle}
          </span>
        </Button>
      ))}
      <Button
        variant="ghost"
        size="sm"
        onClick={resetOverrides}
        className="ml-auto text-xs"
      >
        Reset overrides
      </Button>
    </div>
  );
}
