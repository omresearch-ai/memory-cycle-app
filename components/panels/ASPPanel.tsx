"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { useAppStore, useOutputs } from "@/lib/store";
import { PRODUCTS, YEARS, type Product } from "@/data/constants";

const ASP_PRODUCTS: Product[] = [
  "DRAM_ex_HBM",
  "HBM3E",
  "HBM4",
  "HBM4E",
  "HBM5",
  "NAND",
];

export function ASPPanel() {
  const out = useOutputs();
  const overrides = useAppStore((s) => s.overrides);
  const setAspMultiplier = useAppStore((s) => s.setAspMultiplier);

  const data = YEARS.map((y) => {
    const row: Record<string, number | string> = { year: y };
    for (const p of ASP_PRODUCTS) {
      row[p] = out.asp.aspByProduct[p][y];
    }
    return row;
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>ASP curves — effective ($/Gb)</CardTitle>
        </CardHeader>
        <CardContent>
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => `$${v.toFixed(2)}/Gb`}
                  contentStyle={{ fontSize: 11 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {ASP_PRODUCTS.map((p, i) => (
                  <Line
                    key={p}
                    type="monotone"
                    dataKey={p}
                    stroke={`hsl(${(i * 60) % 360}, 70%, 45%)`}
                    strokeWidth={1.5}
                    dot={false}
                    name={p}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ASP override multipliers (per product)</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-[11px] text-muted-foreground mb-3">
            Stacks on top of the active scenario (1.0 = no override). Range
            0.40-2.00. Use to dial individual products without switching the
            full scenario.
          </p>
          <div className="space-y-3">
            {ASP_PRODUCTS.map((p) => {
              const mult = overrides.aspMultiplierByProduct[p];
              return (
                <div key={p} className="flex items-center gap-3">
                  <div className="w-24 font-mono text-xs">{p}</div>
                  <div className="flex-1">
                    <Slider
                      min={0.4}
                      max={2.0}
                      step={0.05}
                      value={[mult]}
                      onValueChange={([v]) => setAspMultiplier(p, v)}
                    />
                  </div>
                  <div className="w-12 text-right font-mono text-xs">
                    {mult.toFixed(2)}x
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setAspMultiplier(p, 1)}
                    className="h-6 text-xs px-2"
                  >
                    reset
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
