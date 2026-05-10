"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  ReferenceLine, LabelList,
} from "recharts";
import { useAppStore, hasOverrides } from "@/lib/store";
import { tornado, waterfall } from "@/lib/viz";
import type { ScenarioId } from "@/lib/types";
import { Button } from "@/components/ui/button";

const fmt$ = (n: number) =>
  n >= 0 ? `+$${n.toFixed(0)}` : `-$${Math.abs(n).toFixed(0)}`;

const SCENARIO_OPTIONS: { id: ScenarioId; label: string }[] = [
  { id: "davidson-bull", label: "Davidson Bull" },
  { id: "melius-aggressive", label: "Melius Aggressive" },
  { id: "super-cycle", label: "Super-Cycle" },
  { id: "base-consensus", label: "Base Consensus" },
  { id: "sell-side-median", label: "Sell-Side Median" },
  { id: "bear-samsung-flood", label: "Bear-A Samsung Flood" },
  { id: "bear-china-overcap", label: "Bear-B China Overcap" },
  { id: "bear-ai-capex-pause", label: "Bear-C AI Capex Pause" },
  { id: "bear-cyclical-crash", label: "Bear-D Cyclical Crash" },
  { id: "bear-geopolitical", label: "Bear-E Geopolitical" },
];

export function VisualizationsPanel() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [perturb, setPerturb] = useState<0.10 | 0.25 | 0.50>(0.10);
  const [waterfallTo, setWaterfallTo] = useState<ScenarioId>("davidson-bull");

  const dirty = hasOverrides(overrides);

  const tornadoBars = useMemo(
    () => tornado(scenario, overrides, perturb),
    [scenario, overrides, perturb],
  );
  const waterfallSteps = useMemo(
    () => waterfall(scenario, waterfallTo, overrides),
    [scenario, waterfallTo, overrides],
  );

  // Top 3 explained variance
  const total = tornadoBars.reduce(
    (s, b) => s + Math.abs(b.upDelta) + Math.abs(b.downDelta),
    0,
  );
  const top3 = tornadoBars.slice(0, 3).reduce(
    (s, b) => s + Math.abs(b.upDelta) + Math.abs(b.downDelta),
    0,
  );
  const top3Pct = total > 0 ? (top3 / total) * 100 : 0;

  // Tornado data shape for Recharts: stacked horizontal bars.
  const tornadoData = tornadoBars.map((b) => ({
    name: b.name,
    down: b.downDelta,
    up: b.upDelta,
  }));

  // Waterfall data shape: each bar is the delta; we use stacked invisible
  // base + visible delta to fake a waterfall in Recharts.
  const wfData = waterfallSteps.map((s, i) => {
    const isTotal = i === 0 || i === waterfallSteps.length - 1;
    return {
      name: s.label,
      base: isTotal ? 0 : Math.min(s.cumulative - s.delta, s.cumulative),
      delta: isTotal ? s.cumulative : Math.abs(s.delta),
      total: s.cumulative,
      isTotal,
      direction: s.delta >= 0 ? "up" : "down",
    };
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>
            Tornado — MU PT sensitivity (active: {scenario})
            {dirty && (
              <span className="ml-2 text-[10px] uppercase font-mono px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded">
                overrides active
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-3 text-xs">
            <span className="text-muted-foreground">Perturbation:</span>
            {[0.10, 0.25, 0.50].map((p) => (
              <Button
                key={p}
                size="sm"
                variant={perturb === p ? "default" : "outline"}
                onClick={() => setPerturb(p as 0.1 | 0.25 | 0.5)}
                className="h-6 text-xs px-2"
              >
                ±{p * 100}%
              </Button>
            ))}
          </div>
          <div style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tornadoData} layout="vertical" stackOffset="sign" margin={{ left: 30, right: 30 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={120} />
                <Tooltip
                  formatter={(v: number) => fmt$(v)}
                  contentStyle={{ fontSize: 11 }}
                />
                <ReferenceLine x={0} stroke="#888" />
                <Bar dataKey="down" stackId="a" fill="#ef4444">
                  <LabelList dataKey="down" position="left" formatter={(v: number) => fmt$(v)} fontSize={9} />
                </Bar>
                <Bar dataKey="up" stackId="a" fill="#10b981">
                  <LabelList dataKey="up" position="right" formatter={(v: number) => fmt$(v)} fontSize={9} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            Top 3 inputs explain <span className="font-semibold">{top3Pct.toFixed(0)}%</span> of MU PT variance.
            HBM ASP and DRAM ex-HBM ASP dominate; PE multiple compression matters most in bear scenarios.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Waterfall — {scenario} → <select
              className="ml-1 text-xs border rounded px-1"
              value={waterfallTo}
              onChange={(e) => setWaterfallTo(e.target.value as ScenarioId)}
            >
              {SCENARIO_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wfData} margin={{ top: 10, right: 12, left: 12, bottom: 30 }}>
                <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-25} textAnchor="end" interval={0} height={60} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => `$${v.toFixed(0)}`}
                  contentStyle={{ fontSize: 11 }}
                />
                <Bar dataKey="base" stackId="w" fill="transparent" />
                <Bar dataKey="delta" stackId="w">
                  {wfData.map((d, i) => (
                    <Cell
                      key={i}
                      fill={
                        d.isTotal
                          ? "#3b82f6"
                          : d.direction === "up"
                          ? "#10b981"
                          : "#ef4444"
                      }
                    />
                  ))}
                  <LabelList
                    dataKey="total"
                    position="top"
                    formatter={(v: number) => `$${v.toFixed(0)}`}
                    fontSize={9}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            Decomposition uses revenue-attribution heuristic (HBM / DRAM / NAND
            allocated by their share of total revenue delta) plus GM band shift +
            PE multiple residual. Useful for narrative; exact decomposition is
            scenario-dependent (mechanisms are not strictly independent).
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
