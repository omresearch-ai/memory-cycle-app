"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { useAppStore } from "@/lib/store";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { YEARS, type Year } from "@/data/constants";

// Phase N4 — Cycle Phase Diagram. Pure SVG clock with 4 phase quadrants:
// Trough → Recovery → Peak → Decline. Hands per product (DRAM/HBM/NAND).

type Phase = "Trough" | "Recovery" | "Peak" | "Decline";

function classifyPhase(tightness: number, derivative: number): Phase {
  if (tightness < 0.85) return "Trough";
  if (tightness >= 1.05) return "Peak";
  if (derivative > 0) return "Recovery";
  return "Decline";
}

// Map phase + tightness to angle (in degrees, 0 = top, clockwise).
// Trough: 270-360 (left bottom → top); Recovery: 0-90 (top right);
// Peak: 90-180 (right bottom); Decline: 180-270 (bottom left).
function phaseToAngle(phase: Phase, tightness: number, derivative: number): number {
  switch (phase) {
    case "Trough":
      // map tightness 0.5-0.85 to 270-360 (worst at 270, exiting at 360)
      return 270 + Math.min(90, ((tightness - 0.5) / 0.35) * 90);
    case "Recovery":
      // tightness 0.85-1.05, derivative > 0
      return ((tightness - 0.85) / 0.20) * 90;
    case "Peak":
      // tightness ≥ 1.05
      return 90 + Math.min(90, ((tightness - 1.05) / 0.50) * 90);
    case "Decline":
      // tightness 1.05 → 0.85, derivative < 0
      return 180 + ((1.05 - tightness) / 0.20) * 90;
  }
  void derivative;
  return 0;
}

interface ProductPosition {
  product: string;
  tightness: number;
  derivative: number;
  phase: Phase;
  angle: number;
}

function computePositions(
  scenario: import("@/lib/types").ScenarioId,
  overrides: import("@/lib/store").UIOverrides,
  year: Year,
): ProductPosition[] {
  const out = runModel(buildInputs(scenario, overrides));
  const products: { name: string; t: number; d: number }[] = [];
  // DRAM ex-HBM
  const dramT = out.balance.rawTightness.DRAM_ex_HBM[year];
  const dramTPrev = year > 2026 ? out.balance.rawTightness.DRAM_ex_HBM[(year - 1) as Year] : dramT;
  products.push({ name: "DRAM ex-HBM", t: dramT, d: dramT - dramTPrev });
  // HBM family aggregate (use bit-effective)
  let hbmT = 0;
  let hbmTPrev = 0;
  let hbmCount = 0;
  for (const g of ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"] as const) {
    if (out.balance.bitEffectiveHBMTightness[g][year] > 0) {
      hbmT += out.balance.bitEffectiveHBMTightness[g][year];
      if (year > 2026) {
        hbmTPrev += out.balance.bitEffectiveHBMTightness[g][(year - 1) as Year];
      }
      hbmCount++;
    }
  }
  if (hbmCount > 0) {
    hbmT /= hbmCount;
    hbmTPrev /= Math.max(1, hbmCount);
    // Cap at 5 for display sanity (actual values can be very high)
    hbmT = Math.min(5, hbmT);
    hbmTPrev = Math.min(5, hbmTPrev);
  }
  products.push({ name: "HBM (bit-eff)", t: hbmT, d: hbmT - hbmTPrev });
  // NAND
  const nandT = out.balance.rawTightness.NAND[year];
  const nandTPrev = year > 2026 ? out.balance.rawTightness.NAND[(year - 1) as Year] : nandT;
  products.push({ name: "NAND", t: nandT, d: nandT - nandTPrev });

  return products.map((p) => {
    const phase = classifyPhase(p.t, p.d);
    const angle = phaseToAngle(phase, p.t, p.d);
    return { product: p.name, tightness: p.t, derivative: p.d, phase, angle };
  });
}

export function CyclePhaseDiagram() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [year, setYear] = useState<Year>(2026);

  const positions = useMemo(
    () => computePositions(scenario, overrides, year),
    [scenario, overrides, year],
  );

  const W = 360, H = 360, cx = W / 2, cy = H / 2, R = 140;
  const phaseColors = {
    Trough: "#fee2e2",
    Recovery: "#fef3c7",
    Peak: "#d1fae5",
    Decline: "#fef3c7",
  };

  function arc(startDeg: number, endDeg: number, color: string, label: string) {
    const sa = ((startDeg - 90) * Math.PI) / 180;
    const ea = ((endDeg - 90) * Math.PI) / 180;
    const x1 = cx + R * Math.cos(sa);
    const y1 = cy + R * Math.sin(sa);
    const x2 = cx + R * Math.cos(ea);
    const y2 = cy + R * Math.sin(ea);
    const path = `M${cx},${cy} L${x1},${y1} A${R},${R} 0 0 1 ${x2},${y2} Z`;
    const ma = ((startDeg + endDeg) / 2 - 90) * Math.PI / 180;
    const lx = cx + R * 0.7 * Math.cos(ma);
    const ly = cy + R * 0.7 * Math.sin(ma);
    return (
      <g>
        <path d={path} fill={color} opacity={0.35} stroke="#888" strokeWidth={1} />
        <text x={lx} y={ly} fontSize={11} fontWeight={600} textAnchor="middle">
          {label}
        </text>
      </g>
    );
  }

  const handColors = ["#3b82f6", "#a855f7", "#10b981"];

  function summary(): string {
    const parts = positions.map(
      (p) => `${p.product} ${p.phase.toLowerCase()} (T=${p.tightness.toFixed(2)})`,
    );
    return parts.join(". ") + ".";
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cycle Phase Diagram — FY{year}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col md:flex-row gap-4">
          <svg width={W} height={H} className="border rounded">
            {arc(0, 90, phaseColors.Recovery, "Recovery")}
            {arc(90, 180, phaseColors.Peak, "Peak")}
            {arc(180, 270, phaseColors.Decline, "Decline")}
            {arc(270, 360, phaseColors.Trough, "Trough")}
            {/* Hands */}
            {positions.map((p, i) => {
              const ang = ((p.angle - 90) * Math.PI) / 180;
              const x2 = cx + R * 0.92 * Math.cos(ang);
              const y2 = cy + R * 0.92 * Math.sin(ang);
              return (
                <g key={p.product}>
                  <line
                    x1={cx} y1={cy} x2={x2} y2={y2}
                    stroke={handColors[i]} strokeWidth={3} strokeLinecap="round"
                  />
                  <circle cx={x2} cy={y2} r={5} fill={handColors[i]} />
                </g>
              );
            })}
            {/* Center dot */}
            <circle cx={cx} cy={cy} r={6} fill="#333" />
          </svg>
          <div className="flex-1 space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Year</div>
              <Slider
                min={2026} max={2035} step={1}
                value={[year]}
                onValueChange={([v]) => setYear(v as Year)}
              />
              <div className="text-xs font-mono mt-1">FY{year}</div>
            </div>
            <div className="space-y-1">
              {positions.map((p, i) => (
                <div key={p.product} className="flex items-center gap-2 text-xs">
                  <span className="w-3 h-3 rounded-full" style={{ background: handColors[i] }} />
                  <span className="font-mono w-24">{p.product}</span>
                  <span className="font-mono">{p.phase}</span>
                  <span className="text-muted-foreground">
                    T={p.tightness.toFixed(2)} d={p.derivative >= 0 ? "+" : ""}{p.derivative.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-muted-foreground border rounded p-2 bg-muted/20">
              {summary()}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Export classifier for tests.
export { classifyPhase };
