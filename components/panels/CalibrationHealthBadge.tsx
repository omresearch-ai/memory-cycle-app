"use client";

import { useMemo } from "react";
import { useAppStore } from "@/lib/store";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { realityCheck } from "@/lib/earnings";
import { cn } from "@/lib/utils";

// Phase N1 — calibration health visible at top of app, not buried in tab.
export function CalibrationHealthBadge() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);

  const { greenN, total, pct, band } = useMemo(() => {
    const out = runModel(buildInputs(scenario, overrides));
    const rows = realityCheck(out);
    const greenN = rows.filter((r) => r.band === "green").length;
    const yellowN = rows.filter((r) => r.band === "yellow").length;
    const total = rows.length;
    const pct = (greenN / total) * 100;
    const band = pct >= 70 ? "good" : pct >= 33 ? "fair" : "poor";
    void yellowN;
    return { greenN, total, pct, band };
  }, [scenario, overrides]);

  const tone = {
    good: "bg-emerald-100 text-emerald-900 border-emerald-300",
    fair: "bg-amber-100 text-amber-900 border-amber-300",
    poor: "bg-red-100 text-red-900 border-red-300",
  }[band];

  return (
    <div className={cn("text-[11px] font-mono px-2 py-1 rounded border", tone)}>
      Cal Health: <span className="font-bold">{greenN}/{total}</span> green
      {" "}({pct.toFixed(0)}%)
    </div>
  );
}
