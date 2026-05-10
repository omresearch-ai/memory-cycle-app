"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMemo } from "react";
import { useAppStore, hasOverrides } from "@/lib/store";
import {
  buildSensitivityGrid,
  ptColorClass,
} from "@/lib/sensitivity";
import { CURRENT_PRICES } from "@/data/constants";
import { cn } from "@/lib/utils";

const ASP_RANGE = [0.6, 0.8, 1.0, 1.2, 1.4, 1.6];
const SHARE_RANGE = [0.7, 0.85, 1.0, 1.15, 1.3];

export function SensitivityPanel() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const setHbmAspHaircut = useAppStore((s) => s.setHbmAspHaircut);
  const setDramAspHaircut = useAppStore((s) => s.setDramAspHaircut);
  const setGmCompression = useAppStore((s) => s.setGmCompression);
  const setFy27HbmUnitsUplift = useAppStore((s) => s.setFy27HbmUnitsUplift);
  const resetOverrides = useAppStore((s) => s.resetOverrides);

  const dirty = hasOverrides(overrides);

  // Memoize on every dependency the grid actually reads. Each cell runs the
  // full model, so 30 runs per recompute.
  const grid = useMemo(
    () =>
      buildSensitivityGrid(
        scenario,
        ASP_RANGE,
        SHARE_RANGE,
        overrides,
      ),
    [scenario, overrides],
  );

  // E.2 slider values map: store value (multiplier) ↔ UI display (haircut %).
  const hbmHaircutPct = Math.round((1 - overrides.hbmAspHaircut) * 100);
  const dramHaircutPct = Math.round((1 - overrides.dramAspHaircut) * 100);
  const gmCompPct = Math.round(-overrides.gmCompression * 100);
  const fy27UpliftPct = Math.round((overrides.fy27HbmUnitsUplift - 1) * 100);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
      <Card>
        <CardHeader>
          <CardTitle>
            MU FY30 Davidson PT — sensitivity to HBM ASP × MU HBM mix
            {dirty && (
              <span className="ml-2 text-[10px] uppercase font-mono px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded">
                overrides active
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-[11px] text-muted-foreground mb-3">
            Rows: HBM ASP multiplier (across HBM3 / HBM3E / HBM4 / HBM4E /
            HBM5 simultaneously). Columns: Micron HBM wafer-mix multiplier
            (rebalanced against DRAM_ex_HBM). Cells: MU FY30 PT via Davidson
            framework (10× EPS_FY30 / 1.331). Anchored to active scenario:
            <span className="font-mono ml-1">{scenario}</span>
            {dirty && " + side-rail overrides"}.
          </p>
          <div className={cn(dirty && "ring-2 ring-amber-200/80 rounded-md")}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>HBM ASP ↓ / MU mix →</TableHead>
                  {SHARE_RANGE.map((s) => (
                    <TableHead key={s} className="text-right font-mono">
                      {s.toFixed(2)}x
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {grid.map((row, i) => (
                  <TableRow key={ASP_RANGE[i]}>
                    <TableCell className="font-mono">
                      {ASP_RANGE[i].toFixed(2)}x
                    </TableCell>
                    {row.map((cell) => (
                      <TableCell
                        key={cell.muHbmMult}
                        className={cn(
                          "text-right font-mono font-semibold",
                          ptColorClass(cell.pt, CURRENT_PRICES.MU_USD),
                          dirty && "bg-amber-50/50",
                        )}
                      >
                        ${cell.pt.toFixed(0)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">
            Color: red &lt; current ${CURRENT_PRICES.MU_USD} (downside); amber 1-2× (modest);
            emerald ≥ 2× (Davidson-bull territory). HBM ASP is the dominant
            driver — top row (0.6× ASP) cuts PT &gt;50% even at +30% MU mix.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stress dials</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-[11px] text-muted-foreground mb-4">
            Stack on top of the active scenario. Grid recomputes live.
          </p>

          {/* HBM ASP haircut: 0% to -60% → multiplier 1.0 to 0.4 */}
          <div className="mb-4">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium">HBM ASP haircut</span>
              <span className="font-mono text-muted-foreground">
                {hbmHaircutPct === 0 ? "0%" : `-${hbmHaircutPct}%`}
              </span>
            </div>
            <Slider
              min={0.4}
              max={1.0}
              step={0.05}
              value={[overrides.hbmAspHaircut]}
              onValueChange={([v]) => setHbmAspHaircut(v)}
            />
            <p className="text-[10px] text-muted-foreground mt-1">
              All HBM gens, all years. Bear default = -30%.
            </p>
          </div>

          {/* DRAM ex-HBM ASP haircut: 0% to -70% */}
          <div className="mb-4">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium">DRAM ex-HBM ASP haircut</span>
              <span className="font-mono text-muted-foreground">
                {dramHaircutPct === 0 ? "0%" : `-${dramHaircutPct}%`}
              </span>
            </div>
            <Slider
              min={0.3}
              max={1.0}
              step={0.05}
              value={[overrides.dramAspHaircut]}
              onValueChange={([v]) => setDramAspHaircut(v)}
            />
            <p className="text-[10px] text-muted-foreground mt-1">
              All years. China-overcap default = -50% FY28+.
            </p>
          </div>

          {/* GM compression: 0pp to -30pp → delta -0.30 to 0 */}
          <div className="mb-4">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium">GM compression</span>
              <span className="font-mono text-muted-foreground">
                {gmCompPct === 0 ? "0pp" : `-${gmCompPct}pp`}
              </span>
            </div>
            <Slider
              min={-0.3}
              max={0}
              step={0.01}
              value={[overrides.gmCompression]}
              onValueChange={([v]) => setGmCompression(v)}
            />
            <p className="text-[10px] text-muted-foreground mt-1">
              Uniform across HBM / DRAM / NAND. Bear default = -10pp HBM.
            </p>
          </div>

          {/* FY27 HBM units uplift: -20% to +60% → multiplier 0.8 to 1.6 */}
          <div className="mb-4">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium">FY27 HBM units uplift</span>
              <span className="font-mono text-muted-foreground">
                {fy27UpliftPct === 0
                  ? "0%"
                  : fy27UpliftPct > 0
                    ? `+${fy27UpliftPct}%`
                    : `${fy27UpliftPct}%`}
              </span>
            </div>
            <Slider
              min={0.8}
              max={1.6}
              step={0.05}
              value={[overrides.fy27HbmUnitsUplift]}
              onValueChange={([v]) => setFy27HbmUnitsUplift(v)}
            />
            <p className="text-[10px] text-muted-foreground mt-1">
              Addresses OPEN_QUESTIONS B-1 — model FY27 HBM at -35% vs UBS-
              implied. +60% closes the gap.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={resetOverrides}
            className="w-full text-xs mt-2"
            disabled={!dirty}
          >
            Reset all sliders
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
