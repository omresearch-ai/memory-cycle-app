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
import {
  ACCELERATORS,
  END_MARKETS,
  HBM_GENS,
  NAND_TIERS,
  YEARS,
} from "@/data/constants";

const fmtBits = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : `${(n / 1e6).toFixed(0)}M`;

export function DemandPanel() {
  const out = useOutputs().demand;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>HBM demand by gen (B Gb)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Gen</TableHead>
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
                  {YEARS.map((y) => (
                    <TableCell key={y} className="text-right font-mono">
                      {fmtBits(out.hbmByGen[g][y])}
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
          <CardTitle>HBM demand by accelerator program (B Gb)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Program</TableHead>
                {YEARS.map((y) => (
                  <TableHead key={y} className="text-right">
                    {y}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {ACCELERATORS.map((a) => (
                <TableRow key={a}>
                  <TableCell className="font-mono">{a}</TableCell>
                  {YEARS.map((y) => (
                    <TableCell key={y} className="text-right font-mono">
                      {fmtBits(out.hbmByProgram[a][y])}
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
          <CardTitle>DRAM ex-HBM demand by end-market (B Gb)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Market</TableHead>
                {YEARS.map((y) => (
                  <TableHead key={y} className="text-right">
                    {y}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {END_MARKETS.map((m) => (
                <TableRow key={m}>
                  <TableCell className="font-mono">{m}</TableCell>
                  {YEARS.map((y) => (
                    <TableCell key={y} className="text-right font-mono">
                      {fmtBits(out.dramByMarket[m][y])}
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
          <CardTitle>NAND demand by tier — note Inference_G3.5 (B Gb)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tier</TableHead>
                {YEARS.map((y) => (
                  <TableHead key={y} className="text-right">
                    {y}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {NAND_TIERS.map((t) => (
                <TableRow key={t}>
                  <TableCell className="font-mono">{t}</TableCell>
                  {YEARS.map((y) => (
                    <TableCell key={y} className="text-right font-mono">
                      {fmtBits(out.nandByTier[t][y])}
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
