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
import { MAKERS, PRODUCTS, YEARS } from "@/data/constants";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";

const fmtBits = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : `${(n / 1e6).toFixed(1)}M`;

export function SupplyPanel() {
  const out = useOutputs().supply;

  // Industry totals chart data — one row per year with one series per product.
  const chartData = YEARS.map((y) => {
    const row: Record<string, number | string> = { year: y };
    for (const p of PRODUCTS) {
      row[p] = out.industryTotals[p][y] / 1e9; // B Gb
    }
    return row;
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Industry supply by product (B Gb)</CardTitle>
        </CardHeader>
        <CardContent>
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => `${v.toFixed(1)}B Gb`}
                  contentStyle={{ fontSize: 11 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {PRODUCTS.filter((p) => p !== "HBM3").map((p, i) => (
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
          <CardTitle>FY30 maker shares (supply)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Maker</TableHead>
                {PRODUCTS.map((p) => (
                  <TableHead key={p} className="text-right">
                    {p}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {MAKERS.map((m) => (
                <TableRow key={m}>
                  <TableCell className="font-mono">{m}</TableCell>
                  {PRODUCTS.map((p) => (
                    <TableCell key={p} className="text-right font-mono">
                      {(out.perMakerShares[p][m][2030] * 100).toFixed(1)}%
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Industry totals — full table (B Gb)</CardTitle>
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
                  {YEARS.map((y) => (
                    <TableCell key={y} className="text-right font-mono">
                      {fmtBits(out.industryTotals[p][y])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
