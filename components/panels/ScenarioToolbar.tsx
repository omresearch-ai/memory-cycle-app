"use client";

import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { SCENARIO_THESIS } from "@/data/presets";
import type { ScenarioId } from "@/lib/types";
import { ExportButton } from "./ExportButton";

const OPTIONS: { id: ScenarioId; label: string; subtitle: string; tone: "bull" | "base" | "bear" }[] = [
  { id: "davidson-bull",        label: "Davidson Bull",   subtitle: "MU $1,000+", tone: "bull" },
  { id: "melius-aggressive",    label: "Melius Aggr",     subtitle: "$100B HBM TAM", tone: "bull" },
  { id: "super-cycle",          label: "Super-Cycle",     subtitle: "G3.5 +12mo early", tone: "bull" },
  { id: "base-consensus",       label: "Calib Base",      subtitle: "MU/SK anchored", tone: "base" },
  { id: "workbook-defaults",    label: "Workbook",        subtitle: "Raw inputs", tone: "base" },
  { id: "sell-side-median",     label: "Sell-Side Med",   subtitle: "Street avg", tone: "base" },
  { id: "bear-samsung-flood",   label: "Bear-A",          subtitle: "Samsung HBM4", tone: "bear" },
  { id: "bear-china-overcap",   label: "Bear-B",          subtitle: "China overcap", tone: "bear" },
  { id: "bear-ai-capex-pause",  label: "Bear-C",          subtitle: "Capex pause", tone: "bear" },
  { id: "bear-cyclical-crash",  label: "Bear-D",          subtitle: "Cyclical crash", tone: "bear" },
  { id: "bear-geopolitical",    label: "Bear-E",          subtitle: "Geopolitical", tone: "bear" },
  { id: "pe-de-rate",           label: "PE De-Rate",      subtitle: "Multiple compression", tone: "bear" },
];

export function ScenarioToolbar() {
  const scenario = useAppStore((s) => s.scenario);
  const setScenario = useAppStore((s) => s.setScenario);
  const resetOverrides = useAppStore((s) => s.resetOverrides);
  const isBear = scenario.startsWith("bear-");
  const isBull =
    scenario === "davidson-bull" ||
    scenario === "melius-aggressive" ||
    scenario === "super-cycle";

  return (
    <div className="space-y-2 border-b pb-3">
      <div className="flex flex-wrap items-center gap-1.5">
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
              "flex flex-col h-auto py-1 px-2 leading-tight items-start text-[11px]",
              scenario !== o.id && o.tone === "bull" && "border-emerald-300/70",
              scenario !== o.id && o.tone === "bear" && "border-red-300/70",
            )}
          >
            <span>{o.label}</span>
            <span className="text-[9px] opacity-70 font-normal">{o.subtitle}</span>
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

      {(isBear || isBull) && (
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
