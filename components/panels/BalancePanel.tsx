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
import { useOutputs } from "@/lib/store";
import { HBM_GENS, PRODUCTS, YEARS } from "@/data/constants";
import { cn } from "@/lib/utils";

// Cell color: green at <0.85 (oversupply), neutral 0.85-1.0, yellow 1.0-1.2,
// red >1.2 (sold out / cycle peak). Capped tightness > 5 displayed as 5+.
function tightnessClass(t: number): string {
  if (t < 0.85) return "bg-emerald-50 text-emerald-900";
  if (t < 1.0) return "bg-emerald-100/60 text-emerald-900";
  if (t < 1.2) return "bg-amber-100/70 text-amber-900";
  if (t < 2.0) return "bg-orange-200/80 text-orange-900";
  return "bg-red-200 text-red-900";
}

function fmtT(t: number) {
  if (t >= 5) return "5+";
  return t.toFixed(2);
}

export function BalancePanel() {
  const out = useOutputs();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Raw tightness (demand / supply) — heatmap</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                {YEARS.map((y) => (
                  <TableHead key={y} className="text-right">
                    {y}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {PRODUCTS.map((p) => (
                <TableRow key={p}>
                  <TableCell className="font-mono">{p}</TableCell>
                  {YEARS.map((y) => {
                    const t = out.balance.rawTightness[p][y];
                    return (
                      <TableCell
                        key={y}
                        className={cn(
                          "text-right font-mono",
                          tightnessClass(t),
                        )}
                      >
                        {fmtT(t)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-[11px] text-muted-foreground mt-2">
            Green = oversupply; yellow ≥ 1.0; red ≥ 1.2 (sold out / Bernstein
            cycle peak). HBM3 supply is zero — Hopper sources from HBM3E pool.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bit-effective HBM tightness (× Melius wafer-area ratio)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>HBM gen</TableHead>
                {YEARS.map((y) => (
                  <TableHead key={y} className="text-right">
                    {y}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {HBM_GENS.map((g) => (
                <TableRow key={g}>
                  <TableCell className="font-mono">{g}</TableCell>
                  {YEARS.map((y) => {
                    const t = out.balance.bitEffectiveHBMTightness[g][y];
                    return (
                      <TableCell
                        key={y}
                        className={cn(
                          "text-right font-mono",
                          tightnessClass(t),
                        )}
                      >
                        {fmtT(t)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-[11px] text-muted-foreground mt-2">
            Bit-trade-ratio: HBM3=2.5 / HBM3E=3.0 / HBM4=3.5 / HBM4E=4.3 / HBM5=5.0.
            Per Melius — captures wafer-area cost of stacking.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
