"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useAppStore } from "@/lib/store";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { EARNINGS_PRINTS, realityCheck } from "@/lib/earnings";
import { cn } from "@/lib/utils";

const BAND_CLASS = {
  green: "bg-emerald-100 text-emerald-900",
  yellow: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-900",
};

export function CalibrationPanel() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);

  const { rows, healthScore } = useMemo(() => {
    const out = runModel(buildInputs(scenario, overrides));
    const rows = realityCheck(out);
    const inGreen = rows.filter((r) => r.band === "green").length;
    const healthScore = (inGreen / rows.length) * 100;
    return { rows, healthScore };
  }, [scenario, overrides]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>
            Reality Check — model vs prints / consensus
            <span className="ml-2 text-xs font-normal">
              Calibration health:{" "}
              <span className={cn(
                "px-2 py-0.5 rounded font-mono",
                healthScore >= 70 ? "bg-emerald-100 text-emerald-900"
                  : healthScore >= 40 ? "bg-amber-100 text-amber-900"
                  : "bg-red-100 text-red-900",
              )}>
                {healthScore.toFixed(0)}%
              </span>{" "}
              of anchors within ±5% (target ≥70%)
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Metric</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Reality</TableHead>
                <TableHead className="text-right">Δ</TableHead>
                <TableHead>Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="font-mono text-xs">{r.metric}</TableCell>
                  <TableCell className="font-mono text-xs">{r.modelValue}</TableCell>
                  <TableCell className="font-mono text-xs">{r.realityValue}</TableCell>
                  <TableCell className={cn("text-right font-mono text-xs", BAND_CLASS[r.band])}>
                    {(r.deltaPct * 100 >= 0 ? "+" : "") + (r.deltaPct * 100).toFixed(1)}%
                  </TableCell>
                  <TableCell className="text-[10px] text-muted-foreground">{r.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-[11px] text-muted-foreground mt-3">
            Green ≤ 5% / Yellow 5-15% / Red &gt; 15%. Hot = model running above
            reality (cycle peak embedded). Cold = model conservative vs prints.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Earnings Tracker — recent prints</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticker</TableHead>
                <TableHead>Quarter</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Rev</TableHead>
                <TableHead>GM</TableHead>
                <TableHead>OP</TableHead>
                <TableHead>EPS</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {EARNINGS_PRINTS.map((p, i) => (
                <TableRow key={i}>
                  <TableCell className="font-mono text-xs">{p.ticker}</TableCell>
                  <TableCell className="font-mono text-xs">{p.quarter}</TableCell>
                  <TableCell className="font-mono text-xs">{p.date}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.rev ? `${p.rev.currency === "USD_M" ? "$" : "KRW"}${p.rev.value}${p.rev.currency === "USD_M" ? "M" : "B"}` : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.gm ? `${(p.gm.value * 100).toFixed(0)}%` : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.op ? `${p.op.currency === "USD_M" ? "$" : "KRW"}${p.op.value}${p.op.currency === "USD_M" ? "M" : "B"}` : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.eps ? `${p.eps.currency === "USD" ? "$" : "KRW"}${p.eps.value}` : "—"}
                  </TableCell>
                  <TableCell className="text-[10px] text-muted-foreground">
                    {p.notes ?? ""}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
