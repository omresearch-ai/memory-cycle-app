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
import { useOutputs, useAppStore, buildInputs } from "@/lib/store";
import { runModel } from "@/lib/model";
import { CURRENT_PRICES } from "@/data/constants";
import type { ScenarioId } from "@/lib/types";

const SCENARIO_LABEL: Record<ScenarioId, string> = {
  "davidson-bull": "Bull",
  "melius-aggressive": "Melius",
  "super-cycle": "Super",
  "base-consensus": "Calib Base",
  "workbook-defaults": "Workbook",
  "sell-side-median": "Median",
  "bear-samsung-flood": "Bear-A",
  "bear-china-overcap": "Bear-B",
  "bear-ai-capex-pause": "Bear-C",
  "bear-cyclical-crash": "Bear-D",
  "bear-geopolitical": "Bear-E",
  "pe-de-rate": "PE De-Rate",
  "user-saved": "Saved",
  custom: "Custom",
};

const SCENARIOS: ScenarioId[] = [
  "davidson-bull",
  "melius-aggressive",
  "super-cycle",
  "base-consensus",
  "sell-side-median",
  "bear-samsung-flood",
  "bear-china-overcap",
  "bear-ai-capex-pause",
  "bear-cyclical-crash",
  "bear-geopolitical",
];

const FRAMEWORK_LABEL: Record<string, string> = {
  davidson_PE_FY30: "Davidson PE_FY30 (10×/1.331)",
  melius_PE_FY28: "Melius PE_FY28 (6.5×)",
  hsbc_PB_NTM: "HSBC P/B NTM (3.0×)",
  ubs_PB_NTM: "UBS P/B NTM (3.14×)",
  bernstein_PE_FY26: "Bernstein PE_FY26 (14×)",
  bottomsup_PE_FY27: "Bottoms-up PE_FY27 (12×)",
};

const fmtUSD = (n: number) => `$${n.toFixed(0)}`;
const fmtKRW = (n: number) =>
  n >= 1_000_000 ? `KRW${(n / 1_000_000).toFixed(2)}M` : `KRW${(n / 1000).toFixed(0)}k`;

export function ValuationPanel() {
  const overrides = useAppStore((s) => s.overrides);
  const out = useOutputs();
  const muRefs = out.valuation.byTicker.MU?.results ?? [];
  const skRefs = out.valuation.byTicker.SK_Hynix?.results ?? [];

  // Compute all 3 scenarios in parallel for the comparison table. (Active
  // scenario triggers store re-render; the other two are pure re-runs.)
  const allRuns = SCENARIOS.map((s) => ({
    scenario: s,
    out: runModel(buildInputs(s, overrides)),
  }));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>MU PT — current scenario</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Framework</TableHead>
                <TableHead className="text-right">PT</TableHead>
                <TableHead className="text-right">vs ${CURRENT_PRICES.MU_USD}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {muRefs.map((r) => {
                const upside = r.pt / CURRENT_PRICES.MU_USD - 1;
                return (
                  <TableRow key={r.framework}>
                    <TableCell className="font-mono">
                      {FRAMEWORK_LABEL[r.framework] ?? r.framework}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fmtUSD(r.pt)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {(upside * 100).toFixed(0)}%
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SK Hynix PT — current scenario</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Framework</TableHead>
                <TableHead className="text-right">PT (KRW)</TableHead>
                <TableHead className="text-right">PT (USD)</TableHead>
                <TableHead className="text-right">vs KRW{(CURRENT_PRICES.SK_HYNIX_KRW / 1000).toFixed(0)}k</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {skRefs.map((r) => {
                const upside = r.pt / CURRENT_PRICES.SK_HYNIX_KRW - 1;
                return (
                  <TableRow key={r.framework}>
                    <TableCell className="font-mono">
                      {FRAMEWORK_LABEL[r.framework] ?? r.framework}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fmtKRW(r.pt)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      ${r.ptUSD.toFixed(0)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {(upside * 100).toFixed(0)}%
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cross-scenario comparison (median PT)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticker</TableHead>
                {SCENARIOS.map((s) => (
                  <TableHead key={s} className="text-right">
                    {SCENARIO_LABEL[s]}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(["MU", "SK_Hynix"] as const).map((ticker) => (
                <TableRow key={ticker}>
                  <TableCell className="font-mono">{ticker}</TableCell>
                  {allRuns.map(({ scenario, out: o }) => {
                    const tv = o.valuation.byTicker[ticker];
                    if (!tv)
                      return <TableCell key={scenario} className="text-right" />;
                    const r = tv.range.base;
                    return (
                      <TableCell
                        key={scenario}
                        className="text-right font-mono"
                      >
                        {ticker === "MU" ? fmtUSD(r) : fmtKRW(r)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
