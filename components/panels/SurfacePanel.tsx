"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppStore } from "@/lib/store";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { CURRENT_PRICES } from "@/data/constants";
import type { ScenarioId } from "@/lib/types";

// Phase N6 — 2.5D Sensitivity Surface. Three contour plots (low/mid/high z)
// stacked vertically per ticker. NO Three.js — pure SVG cell grid.

type ZAxis = "pe" | "gm" | "dram-asp" | "tax";

const ZAXES: { id: ZAxis; label: string }[] = [
  { id: "pe", label: "PE multiple (Davidson)" },
  { id: "gm", label: "GM compression" },
  { id: "dram-asp", label: "DRAM ex-HBM ASP" },
  { id: "tax", label: "Tax rate (proxy via PE bottoms-up)" },
];

const ASP_RANGE = [0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6];
const SHARE_RANGE = [0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4];

function zValues(zAxis: ZAxis): { low: number; mid: number; high: number } {
  switch (zAxis) {
    case "pe":
      return { low: 0.7, mid: 1.0, high: 1.3 };
    case "gm":
      return { low: -0.10, mid: 0, high: 0.05 };
    case "dram-asp":
      return { low: 0.7, mid: 1.0, high: 1.3 };
    case "tax":
      return { low: 0.85, mid: 1.0, high: 1.15 }; // proxy via bottoms-up PE
  }
}

function applyZ(
  zAxis: ZAxis,
  zValue: number,
  o: import("@/lib/store").UIOverrides,
): import("@/lib/store").UIOverrides {
  const next: import("@/lib/store").UIOverrides = {
    ...o,
    aspMultiplierByProduct: { ...o.aspMultiplierByProduct },
    peCompression: { ...(o.peCompression ?? {
      davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1,
    }) },
  };
  if (zAxis === "pe") {
    next.peCompression!.davidson = zValue;
  } else if (zAxis === "gm") {
    next.gmCompression = zValue;
  } else if (zAxis === "dram-asp") {
    next.aspMultiplierByProduct.DRAM_ex_HBM = zValue;
  } else if (zAxis === "tax") {
    next.peCompression!.bottomsup = zValue;
  }
  return next;
}

interface Cell {
  asp: number; share: number; pt: number;
}

function buildGrid(
  scenario: ScenarioId,
  base: import("@/lib/store").UIOverrides,
  zAxis: ZAxis,
  zValue: number,
): Cell[] {
  const cells: Cell[] = [];
  for (const asp of ASP_RANGE) {
    for (const share of SHARE_RANGE) {
      const overrides = applyZ(zAxis, zValue, {
        ...base,
        hbmAspHaircut: asp,
        muHbmMixMultiplier: share,
      });
      const out = runModel(buildInputs(scenario, overrides));
      const pt = out.valuation.byTicker.MU?.results.find(
        (r) => r.framework === "davidson_PE_FY30",
      )?.pt ?? 0;
      cells.push({ asp, share, pt });
    }
  }
  return cells;
}

function ptColor(pt: number): string {
  // Anchored to current MU price ($757). Cells below current = red;
  // bands above scale to bull-case multiples.
  const cur = CURRENT_PRICES.MU_USD;
  if (pt < cur * 0.5) return "#fee2e2";
  if (pt < cur) return "#fef3c7";
  if (pt < cur * 1.3) return "#d1fae5";
  if (pt < cur * 1.6) return "#a7f3d0";
  if (pt < cur * 2.0) return "#86efac";
  if (pt < cur * 2.5) return "#4ade80";
  return "#22c55e";
}

function Grid({ cells, label }: { cells: Cell[]; label: string }) {
  const cellW = 32, cellH = 24;
  const padL = 56, padT = 22;
  const W = padL + ASP_RANGE.length * cellW + 16;
  const H = padT + SHARE_RANGE.length * cellH + 22;

  let min = Infinity, max = -Infinity;
  let minCell = cells[0], maxCell = cells[0];
  for (const c of cells) {
    if (c.pt < min) { min = c.pt; minCell = c; }
    if (c.pt > max) { max = c.pt; maxCell = c; }
  }

  return (
    <div>
      <div className="text-xs font-semibold mb-1">{label}</div>
      <svg width={W} height={H} className="border rounded">
        {/* X axis labels */}
        {ASP_RANGE.map((asp, i) => (
          <text key={asp} x={padL + i * cellW + cellW / 2} y={padT - 6} fontSize={8} textAnchor="middle">
            {asp.toFixed(1)}
          </text>
        ))}
        {/* Y axis labels */}
        {SHARE_RANGE.map((sh, j) => (
          <text key={sh} x={padL - 4} y={padT + j * cellH + cellH / 2 + 3} fontSize={9} textAnchor="end">
            {sh.toFixed(2)}
          </text>
        ))}
        {/* Cells */}
        {cells.map((c, i) => {
          const xi = ASP_RANGE.indexOf(c.asp);
          const yi = SHARE_RANGE.indexOf(c.share);
          return (
            <g key={i}>
              <rect
                x={padL + xi * cellW} y={padT + yi * cellH}
                width={cellW - 1} height={cellH - 1}
                fill={ptColor(c.pt)}
              />
              <text
                x={padL + xi * cellW + cellW / 2}
                y={padT + yi * cellH + cellH / 2 + 3}
                fontSize={8} textAnchor="middle"
              >
                {c.pt.toFixed(0)}
              </text>
            </g>
          );
        })}
        {/* Axis labels */}
        <text x={padL + (ASP_RANGE.length * cellW) / 2} y={H - 6} fontSize={9} textAnchor="middle">
          HBM ASP multiplier →
        </text>
        <text x={12} y={padT + (SHARE_RANGE.length * cellH) / 2}
              fontSize={9} textAnchor="middle"
              transform={`rotate(-90, 12, ${padT + (SHARE_RANGE.length * cellH) / 2})`}>
          MU mix →
        </text>
      </svg>
      <div className="text-[10px] text-muted-foreground mt-1">
        max ${max.toFixed(0)} at (asp={maxCell.asp.toFixed(1)}, mix={maxCell.share.toFixed(2)});
        min ${min.toFixed(0)} at (asp={minCell.asp.toFixed(1)}, mix={minCell.share.toFixed(2)})
      </div>
    </div>
  );
}

export function SurfacePanel() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [zAxis, setZAxis] = useState<ZAxis>("pe");

  const z = zValues(zAxis);
  const lowGrid = useMemo(() => buildGrid(scenario, overrides, zAxis, z.low), [scenario, overrides, zAxis, z.low]);
  const midGrid = useMemo(() => buildGrid(scenario, overrides, zAxis, z.mid), [scenario, overrides, zAxis, z.mid]);
  const highGrid = useMemo(() => buildGrid(scenario, overrides, zAxis, z.high), [scenario, overrides, zAxis, z.high]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          2.5D Sensitivity Surface — MU PT contour plots stacked by Z-axis
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 mb-4 text-xs">
          <span className="text-muted-foreground">Z-axis:</span>
          <select
            className="border rounded px-2 py-1 text-xs"
            value={zAxis}
            onChange={(e) => setZAxis(e.target.value as ZAxis)}
          >
            {ZAXES.map((z) => (
              <option key={z.id} value={z.id}>{z.label}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Grid cells={lowGrid} label={`Low z (${z.low})`} />
          <Grid cells={midGrid} label={`Mid z (${z.mid})`} />
          <Grid cells={highGrid} label={`High z (${z.high})`} />
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">
          12×8 grid (96 cells per layer; 288 total). X = HBM ASP multiplier
          0.5-1.6×; Y = MU HBM mix 0.7-1.4×; cell = MU FY30 Davidson PT.
          Z-axis layered as low/mid/high — pick variable to compare three
          stacked surfaces. Pure SVG, no Three.js.
        </p>
      </CardContent>
    </Card>
  );
}

export { buildGrid, applyZ };
