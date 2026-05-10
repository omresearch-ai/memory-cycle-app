"use client";

import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { SCENARIO_THESIS } from "@/data/presets";
import type { ScenarioId } from "@/lib/types";
import { ExportButton } from "./ExportButton";

const OPTIONS: { id: ScenarioId; label: string; subtitle: string }[] = [
  { id: "davidson-bull",        label: "Davidson Bull",     subtitle: "MU $1,000+" },
  { id: "base-consensus",       label: "Base",              subtitle: "Consensus" },
  { id: "bear-samsung-flood",   label: "Bear: Samsung Flood", subtitle: "HBM4 catch-up + LTA break" },
  { id: "bear-china-overcap",   label: "Bear: China Overcap", subtitle: "CXMT 3-5x scale" },
  { id: "bear-ai-capex-pause",  label: "Bear: Capex Pause",   subtitle: "Hyperscaler pause" },
];

export function ScenarioToolbar() {
  const scenario = useAppStore((s) => s.scenario);
  const setScenario = useAppStore((s) => s.setScenario);
  const resetOverrides = useAppStore((s) => s.resetOverrides);
  const isBear = scenario.startsWith("bear-");

  return (
    <div className="space-y-2 border-b pb-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground mr-1">
          Scenario
        </span>
        {OPTIONS.map((o) => (
          <Button
            key={o.id}
            variant={scenario === o.id ? "default" : "outline"}
            size="sm"
            onClick={() => setScenario(o.id)}
            className={cn(
              "flex flex-col h-auto py-1.5 px-2.5 leading-tight items-start",
            )}
          >
            <span className="text-xs">{o.label}</span>
            <span className="text-[10px] opacity-70 font-normal">
              {o.subtitle}
            </span>
          </Button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={resetOverrides}
            className="text-xs"
          >
            Reset overrides
          </Button>
          <ExportButton />
        </div>
      </div>

      {(isBear || scenario === "davidson-bull") && (
        <div
          className={cn(
            "text-[11px] rounded-md px-3 py-1.5 border",
            isBear
              ? "bg-red-50 border-red-200 text-red-900"
              : "bg-emerald-50 border-emerald-200 text-emerald-900",
          )}
        >
          <span className="font-semibold mr-1">Thesis:</span>
          {SCENARIO_THESIS[scenario]}
        </div>
      )}
    </div>
  );
}
