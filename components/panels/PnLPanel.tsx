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
import { YEARS, type Maker } from "@/data/constants";

const fmtUSD = (n: number) =>
  n >= 1000 ? `$${(n / 1000).toFixed(1)}B` : `$${n.toFixed(0)}M`;

const fmtKRW = (n: number) =>
  n >= 1_000_000_000_000
    ? `KRW${(n / 1_000_000_000_000).toFixed(1)}T`
    : n >= 1_000_000_000
      ? `KRW${(n / 1_000_000).toFixed(0)}B` // n is in millions of KRW
      : `KRW${n.toFixed(0)}M`;

function MakerBlock({ maker, currency }: { maker: Maker; currency: "USD" | "KRW" }) {
  const out = useOutputs();
  const block = out.pnl.perMaker[maker];
  const fmt = currency === "USD" ? fmtUSD : fmtKRW;
  // EPS is in native units (USD for MU, KRW for SK_Hynix)
  const fmtEps = (e: number) =>
    currency === "USD"
      ? `$${e.toFixed(1)}`
      : `KRW${(e / 1000).toFixed(0)}k`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {maker} P&L — {currency}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Metric</TableHead>
              {YEARS.map((y) => (
                <TableHead key={y} className="text-right">
                  {y}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="font-mono">Revenue</TableCell>
              {YEARS.map((y) => (
                <TableCell key={y} className="text-right font-mono">
                  {fmt(block.revenueTotal[y])}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell className="font-mono">Gross Profit</TableCell>
              {YEARS.map((y) => (
                <TableCell key={y} className="text-right font-mono">
                  {fmt(block.grossProfit[y])}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell className="font-mono">Weighted GM</TableCell>
              {YEARS.map((y) => (
                <TableCell key={y} className="text-right font-mono">
                  {(block.weightedGM[y] * 100).toFixed(1)}%
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell className="font-mono">OpEx</TableCell>
              {YEARS.map((y) => (
                <TableCell key={y} className="text-right font-mono">
                  {fmt(block.opex[y])}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell className="font-mono">Operating Profit</TableCell>
              {YEARS.map((y) => (
                <TableCell key={y} className="text-right font-mono">
                  {fmt(block.operatingProfit[y])}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell className="font-mono">Net Income</TableCell>
              {YEARS.map((y) => (
                <TableCell key={y} className="text-right font-mono">
                  {fmt(block.netIncome[y])}
                </TableCell>
              ))}
            </TableRow>
            <TableRow className="font-semibold">
              <TableCell className="font-mono">EPS</TableCell>
              {YEARS.map((y) => (
                <TableCell key={y} className="text-right font-mono">
                  {fmtEps(block.eps[y])}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell className="font-mono">BVPS</TableCell>
              {YEARS.map((y) => (
                <TableCell key={y} className="text-right font-mono">
                  {fmtEps(block.bvpsByYear[y])}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export function PnLPanel() {
  return (
    <div className="space-y-4">
      <MakerBlock maker="Micron" currency="USD" />
      <MakerBlock maker="SK_Hynix" currency="KRW" />
      <MakerBlock maker="Samsung" currency="KRW" />
    </div>
  );
}
