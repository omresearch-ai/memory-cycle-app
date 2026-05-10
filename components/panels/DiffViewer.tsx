"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listSnapshots, type Snapshot } from "@/lib/collab";
import { runModel } from "@/lib/model";
import { buildInputs, useAppStore, type UIOverrides } from "@/lib/store";
import type { ScenarioId } from "@/lib/types";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

// Phase N8 — Diff Viewer. Pick 2 snapshots (or current vs snapshot).
// Show input deltas, output (PT/EPS) deltas, ASP overlay.

interface InputDiff {
  key: string;
  a: number | string;
  b: number | string;
  deltaPct: number;
}

function flattenOverrides(o: UIOverrides | unknown): Record<string, number> {
  const obj = (o ?? {}) as UIOverrides;
  const flat: Record<string, number> = {};
  if (obj.aspMultiplierByProduct) {
    for (const [p, v] of Object.entries(obj.aspMultiplierByProduct)) {
      flat[`aspMult.${p}`] = v;
    }
  }
  flat["muHbmMixMultiplier"] = obj.muHbmMixMultiplier ?? 1;
  flat["hbmAspHaircut"] = obj.hbmAspHaircut ?? 1;
  flat["dramAspHaircut"] = obj.dramAspHaircut ?? 1;
  flat["gmCompression"] = obj.gmCompression ?? 0;
  flat["fy27HbmUnitsUplift"] = obj.fy27HbmUnitsUplift ?? 1;
  if (obj.peCompression) {
    for (const [k, v] of Object.entries(obj.peCompression)) {
      flat[`pe.${k}`] = v;
    }
  }
  return flat;
}

function diffOverrides(a: unknown, b: unknown): InputDiff[] {
  const flatA = flattenOverrides(a);
  const flatB = flattenOverrides(b);
  const keys = new Set([...Object.keys(flatA), ...Object.keys(flatB)]);
  const diffs: InputDiff[] = [];
  for (const k of keys) {
    const va = flatA[k] ?? 0;
    const vb = flatB[k] ?? 0;
    if (Math.abs(va - vb) < 1e-9) continue;
    const denom = Math.abs(va) > 0 ? va : 1;
    diffs.push({
      key: k, a: va.toFixed(3), b: vb.toFixed(3),
      deltaPct: ((vb - va) / denom) * 100,
    });
  }
  diffs.sort((x, y) => Math.abs(y.deltaPct) - Math.abs(x.deltaPct));
  return diffs;
}

interface OutputDiff {
  metric: string;
  a: number;
  b: number;
  deltaPct: number;
}

function computeOutputs(
  scenario: ScenarioId,
  overrides: UIOverrides,
): { muD: number; muM: number; skU: number; muEps30: number } {
  const out = runModel(buildInputs(scenario, overrides));
  const muV = out.valuation.byTicker.MU?.results ?? [];
  const skV = out.valuation.byTicker.SK_Hynix?.results ?? [];
  return {
    muD: muV.find((r) => r.framework === "davidson_PE_FY30")?.pt ?? 0,
    muM: muV.find((r) => r.framework === "melius_PE_FY28")?.pt ?? 0,
    skU: skV.find((r) => r.framework === "ubs_PB_NTM")?.pt ?? 0,
    muEps30: out.pnl.perMaker.Micron.eps[2030],
  };
}

export function DiffViewer() {
  const currentScenario = useAppStore((s) => s.scenario);
  const currentOverrides = useAppStore((s) => s.overrides);

  const [snapA, setSnapA] = useState<string>("__current__");
  const [snapB, setSnapB] = useState<string>("__current__");
  const [showAll, setShowAll] = useState(false);

  const snapshots = useMemo(() => listSnapshots(), []);

  const stateA = useMemo(() => {
    if (snapA === "__current__") {
      return { scenario: currentScenario, overrides: currentOverrides as unknown };
    }
    const s = snapshots.find((x) => x.id === snapA);
    return s ? { scenario: s.scenario as ScenarioId, overrides: s.overrides } : null;
  }, [snapA, snapshots, currentScenario, currentOverrides]);

  const stateB = useMemo(() => {
    if (snapB === "__current__") {
      return { scenario: currentScenario, overrides: currentOverrides as unknown };
    }
    const s = snapshots.find((x) => x.id === snapB);
    return s ? { scenario: s.scenario as ScenarioId, overrides: s.overrides } : null;
  }, [snapB, snapshots, currentScenario, currentOverrides]);

  const inputDiffs = useMemo(() => {
    if (!stateA || !stateB) return [];
    return diffOverrides(stateA.overrides, stateB.overrides);
  }, [stateA, stateB]);

  const outputDiffs = useMemo<OutputDiff[]>(() => {
    if (!stateA || !stateB) return [];
    const oa = computeOutputs(stateA.scenario, stateA.overrides as UIOverrides);
    const ob = computeOutputs(stateB.scenario, stateB.overrides as UIOverrides);
    return [
      { metric: "MU Davidson PT", a: oa.muD, b: ob.muD, deltaPct: ((ob.muD - oa.muD) / Math.max(1, oa.muD)) * 100 },
      { metric: "MU Melius PT", a: oa.muM, b: ob.muM, deltaPct: ((ob.muM - oa.muM) / Math.max(1, oa.muM)) * 100 },
      { metric: "SK UBS PT (KRW)", a: oa.skU, b: ob.skU, deltaPct: ((ob.skU - oa.skU) / Math.max(1, oa.skU)) * 100 },
      { metric: "MU EPS_FY30", a: oa.muEps30, b: ob.muEps30, deltaPct: ((ob.muEps30 - oa.muEps30) / Math.max(0.01, oa.muEps30)) * 100 },
    ];
  }, [stateA, stateB]);

  const visibleInputDiffs = showAll
    ? inputDiffs
    : inputDiffs.slice(0, 10);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Diff Viewer — compare snapshots</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-4 mb-3 text-xs">
          <div>
            <label className="block text-muted-foreground mb-1">Snapshot A</label>
            <select className="border rounded px-2 py-1" value={snapA} onChange={(e) => setSnapA(e.target.value)}>
              <option value="__current__">Current state</option>
              {snapshots.map((s: Snapshot) => (
                <option key={s.id} value={s.id}>{s.name} ({s.scenario})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-muted-foreground mb-1">Snapshot B</label>
            <select className="border rounded px-2 py-1" value={snapB} onChange={(e) => setSnapB(e.target.value)}>
              <option value="__current__">Current state</option>
              {snapshots.map((s: Snapshot) => (
                <option key={s.id} value={s.id}>{s.name} ({s.scenario})</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="text-xs font-semibold mb-1">
              Inputs that differ ({inputDiffs.length})
              {inputDiffs.length > 10 && !showAll && (
                <button
                  onClick={() => setShowAll(true)}
                  className="ml-2 text-blue-600 underline text-[10px]"
                >
                  show all
                </button>
              )}
            </div>
            {inputDiffs.length === 0 ? (
              <div className="text-xs text-muted-foreground italic">No input differences.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Input</TableHead>
                    <TableHead className="text-right">A</TableHead>
                    <TableHead className="text-right">B</TableHead>
                    <TableHead className="text-right">Δ%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleInputDiffs.map((d) => (
                    <TableRow key={d.key}>
                      <TableCell className="font-mono text-xs">{d.key}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{d.a}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{d.b}</TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {d.deltaPct >= 0 ? "+" : ""}{d.deltaPct.toFixed(1)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold mb-1">Outputs that differ</div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric</TableHead>
                  <TableHead className="text-right">A</TableHead>
                  <TableHead className="text-right">B</TableHead>
                  <TableHead className="text-right">Δ%</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {outputDiffs.map((d) => (
                  <TableRow key={d.metric}>
                    <TableCell className="font-mono text-xs">{d.metric}</TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {d.metric.includes("KRW") ? `${(d.a / 1000).toFixed(0)}k` : d.a.toFixed(1)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {d.metric.includes("KRW") ? `${(d.b / 1000).toFixed(0)}k` : d.b.toFixed(1)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {d.deltaPct >= 0 ? "+" : ""}{d.deltaPct.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export { diffOverrides };
