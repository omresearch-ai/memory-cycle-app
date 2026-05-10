"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMemo } from "react";
import { useAppStore } from "@/lib/store";
import {
  buildSensitivityGrid,
  ptColorClass,
} from "@/lib/sensitivity";
import { cn } from "@/lib/utils";

const ASP_RANGE = [0.6, 0.8, 1.0, 1.2, 1.4, 1.6];
const SHARE_RANGE = [0.7, 0.85, 1.0, 1.15, 1.3];

export function SensitivityPanel() {
  const scenario = useAppStore((s) => s.scenario);

  // Memoize because each cell triggers a full model run; the grid does
  // ASP_RANGE × SHARE_RANGE = 30 runs.
  const grid = useMemo(
    () => buildSensitivityGrid(scenario, ASP_RANGE, SHARE_RANGE),
    [scenario],
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>
            MU FY30 Davidson PT — sensitivity to HBM ASP × MU HBM mix
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-[11px] text-muted-foreground mb-3">
            Rows: HBM ASP multiplier (across HBM3 / HBM3E / HBM4 / HBM4E /
            HBM5 simultaneously). Columns: Micron HBM wafer-mix multiplier
            (rebalanced against DRAM_ex_HBM). Cells: MU FY30 PT via Davidson
            framework (10× EPS_FY30 / 1.331). Anchored to active scenario:
            <span className="font-mono ml-1">{scenario}</span>.
          </p>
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
                        ptColorClass(cell.pt, 130),
                      )}
                    >
                      ${cell.pt.toFixed(0)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-[11px] text-muted-foreground mt-2">
            Color: red &lt; current $130 (downside); amber 1-2× (modest);
            emerald ≥ 2× (Davidson-bull territory). HBM ASP is the dominant
            driver — top row (0.6× ASP) cuts PT &gt;50% even at +30% MU mix.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
