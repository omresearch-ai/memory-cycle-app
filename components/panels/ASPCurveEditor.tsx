"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { YEARS, type Product, type Year } from "@/data/constants";

// Phase N5 — ASP Curve Editor. Click-to-bump (since true SVG drag is heavy);
// per-cell ±5%/±15% bump buttons that mutate the per-product ASP override.

const PRODUCTS_TO_EDIT: Product[] = [
  "DRAM_ex_HBM",
  "HBM3E",
  "HBM4",
  "HBM4E",
  "NAND",
];

const COLORS: Record<Product, string> = {
  DRAM_ex_HBM: "#3b82f6",
  HBM3: "#94a3b8",
  HBM3E: "#a855f7",
  HBM4: "#10b981",
  HBM4E: "#f59e0b",
  HBM5: "#ec4899",
  NAND: "#06b6d4",
};

export function ASPCurveEditor() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const setAspMultiplier = useAppStore((s) => s.setAspMultiplier);
  const [hoverYear, setHoverYear] = useState<Year | null>(null);

  // Effective ASPs from current state.
  const effective = useMemo(() => {
    const out = runModel(buildInputs(scenario, overrides));
    return out.asp.aspByProduct;
  }, [scenario, overrides]);

  // Bull/bear envelope: run two scenarios for upper/lower bounds.
  const envelope = useMemo(() => {
    const bull = runModel(buildInputs("davidson-bull", overrides));
    const bear = runModel(buildInputs("bear-cyclical-crash", overrides));
    return { bull: bull.asp.aspByProduct, bear: bear.asp.aspByProduct };
  }, [overrides]);

  const W = 700, H = 320;
  const padL = 50, padR = 20, padT = 20, padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  // Find max ASP across all products+years for Y scale.
  let maxAsp = 0;
  for (const p of PRODUCTS_TO_EDIT) {
    for (const y of YEARS) {
      maxAsp = Math.max(maxAsp, envelope.bull[p][y]);
    }
  }
  function xPos(year: Year) {
    return padL + ((year - 2026) / 9) * innerW;
  }
  function yPos(asp: number) {
    return padT + innerH - (asp / maxAsp) * innerH;
  }

  function classify(asp: number, p: Product, y: Year): string {
    const upper = envelope.bull[p][y];
    const lower = envelope.bear[p][y];
    if (asp > upper) return "above bull";
    if (asp < lower) return "below bear";
    if (asp > effective[p][y] * 1.02) return "between base and bull";
    if (asp < effective[p][y] * 0.98) return "between base and bear";
    return "near base";
  }

  function bump(p: Product, pct: number) {
    const cur = overrides.aspMultiplierByProduct[p];
    setAspMultiplier(p, cur * (1 + pct));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>ASP Curve Editor — drag-equivalent (click ± buttons)</CardTitle>
      </CardHeader>
      <CardContent>
        <svg width={W} height={H} className="border rounded">
          {/* Envelope shading */}
          {PRODUCTS_TO_EDIT.map((p) => {
            const points: string[] = [];
            for (const y of YEARS) {
              points.push(`${xPos(y)},${yPos(envelope.bull[p][y])}`);
            }
            for (let i = YEARS.length - 1; i >= 0; i--) {
              const y = YEARS[i];
              points.push(`${xPos(y)},${yPos(envelope.bear[p][y])}`);
            }
            return (
              <polygon
                key={`env-${p}`}
                points={points.join(" ")}
                fill={COLORS[p]} opacity={0.06}
              />
            );
          })}
          {/* Effective ASP lines */}
          {PRODUCTS_TO_EDIT.map((p) => {
            const path = YEARS.map((y, i) =>
              `${i === 0 ? "M" : "L"}${xPos(y)},${yPos(effective[p][y])}`
            ).join(" ");
            return (
              <g key={p}>
                <path d={path} fill="none" stroke={COLORS[p]} strokeWidth={2} />
                {YEARS.map((y) => (
                  <circle
                    key={`${p}-${y}`}
                    cx={xPos(y)} cy={yPos(effective[p][y])}
                    r={hoverYear === y ? 6 : 3}
                    fill={COLORS[p]}
                    stroke="#fff" strokeWidth={1}
                    onMouseEnter={() => setHoverYear(y)}
                    onMouseLeave={() => setHoverYear(null)}
                    style={{ cursor: "pointer" }}
                  />
                ))}
              </g>
            );
          })}
          {/* X axis labels */}
          {YEARS.filter((y, i) => i % 2 === 0).map((y) => (
            <text key={y} x={xPos(y)} y={H - 12} fontSize={9} textAnchor="middle">
              FY{y}
            </text>
          ))}
          {/* Y axis labels */}
          {[0, 0.25, 0.5, 0.75, 1.0].map((frac) => {
            const v = maxAsp * frac;
            return (
              <g key={frac}>
                <text x={padL - 4} y={yPos(v)} fontSize={9} textAnchor="end">
                  ${v.toFixed(1)}
                </text>
                <line x1={padL} y1={yPos(v)} x2={W - padR} y2={yPos(v)}
                      stroke="#e5e7eb" strokeDasharray="2,2" />
              </g>
            );
          })}
        </svg>

        <div className="mt-3 space-y-2">
          {PRODUCTS_TO_EDIT.map((p) => {
            const mult = overrides.aspMultiplierByProduct[p];
            const cls = hoverYear ? classify(effective[p][hoverYear], p, hoverYear) : "";
            return (
              <div key={p} className="flex items-center gap-2 text-xs">
                <span className="w-3 h-3 rounded-full" style={{ background: COLORS[p] }} />
                <span className="font-mono w-24">{p}</span>
                <span className="text-muted-foreground w-20">
                  mult {mult.toFixed(2)}x
                </span>
                <Button size="sm" variant="outline" onClick={() => bump(p, -0.15)} className="h-6 text-xs px-1.5">
                  −15%
                </Button>
                <Button size="sm" variant="outline" onClick={() => bump(p, -0.05)} className="h-6 text-xs px-1.5">
                  −5%
                </Button>
                <Button size="sm" variant="outline" onClick={() => setAspMultiplier(p, 1)} className="h-6 text-xs px-1.5">
                  reset
                </Button>
                <Button size="sm" variant="outline" onClick={() => bump(p, 0.05)} className="h-6 text-xs px-1.5">
                  +5%
                </Button>
                <Button size="sm" variant="outline" onClick={() => bump(p, 0.15)} className="h-6 text-xs px-1.5">
                  +15%
                </Button>
                {hoverYear && (
                  <span className="text-[10px] text-muted-foreground italic">
                    FY{hoverYear}: {cls}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">
          Lines show effective ASP per gen. Shaded envelope = bull/bear range
          per year. Bump buttons apply multiplicative override; cascade re-runs
          and all panels update.
        </p>
      </CardContent>
    </Card>
  );
}
