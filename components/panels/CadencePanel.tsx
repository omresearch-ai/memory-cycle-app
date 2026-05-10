"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useAppStore } from "@/lib/store";
import { cadenceRows, listQuartersForTicker } from "@/lib/cadence";
import { cn } from "@/lib/utils";

const PRE_PRINT_KEY = "memory-cycle:pre-prints";

interface PrePrint {
  id: string;
  ticker: "MU" | "SK_Hynix";
  quarter: string;
  scenario: string;
  modelEps: number;
  takenAt: number;
}

function loadPrePrints(): PrePrint[] {
  try {
    const raw = window.localStorage.getItem(PRE_PRINT_KEY);
    return raw ? (JSON.parse(raw) as PrePrint[]) : [];
  } catch { return []; }
}

function savePrePrints(arr: PrePrint[]) {
  try { window.localStorage.setItem(PRE_PRINT_KEY, JSON.stringify(arr)); } catch {}
}

export function CadencePanel() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [ticker, setTicker] = useState<"MU" | "SK_Hynix">("MU");
  const quarters = listQuartersForTicker(ticker);
  const [quarter, setQuarter] = useState(quarters[0]);
  const [prePrints, setPrePrints] = useState<PrePrint[]>(loadPrePrints());

  const rows = useMemo(
    () => cadenceRows(scenario, overrides, ticker, quarter),
    [scenario, overrides, ticker, quarter],
  );

  function snapshotPrePrint() {
    const epsRow = rows.find((r) => r.metric === "EPS");
    if (!epsRow) return;
    const next: PrePrint = {
      id: `pp-${Date.now()}`,
      ticker, quarter, scenario,
      modelEps: epsRow.modelValue,
      takenAt: Date.now(),
    };
    const all = [...prePrints, next];
    setPrePrints(all);
    savePrePrints(all);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quarterly Cadence — model vs consensus</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 mb-3 text-xs flex-wrap">
          <span className="text-muted-foreground">Ticker:</span>
          {(["MU", "SK_Hynix"] as const).map((t) => (
            <Button
              key={t} size="sm" variant={ticker === t ? "default" : "outline"}
              onClick={() => {
                setTicker(t);
                setQuarter(listQuartersForTicker(t)[0]);
              }}
              className="h-6 text-xs px-2"
            >{t}</Button>
          ))}
          <span className="text-muted-foreground ml-3">Quarter:</span>
          <select className="border rounded px-2 py-1 text-xs"
                  value={quarter} onChange={(e) => setQuarter(e.target.value)}>
            {quarters.map((q) => <option key={q} value={q}>{q}</option>)}
          </select>
          <Button size="sm" variant="outline" onClick={snapshotPrePrint} className="h-6 text-xs px-2 ml-auto">
            Pre-Print snapshot
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Metric</TableHead>
              <TableHead className="text-right">Model</TableHead>
              <TableHead className="text-right">Consensus</TableHead>
              <TableHead className="text-right">Δ%</TableHead>
              <TableHead>Surprise</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.metric}>
                <TableCell className="font-mono text-xs">{r.metric}</TableCell>
                <TableCell className="text-right font-mono text-xs">{r.modelDisplay}</TableCell>
                <TableCell className="text-right font-mono text-xs">{r.consDisplay}</TableCell>
                <TableCell className={cn("text-right font-mono text-xs",
                  r.direction === "upside" ? "bg-emerald-50 text-emerald-900" :
                  r.direction === "downside" ? "bg-red-50 text-red-900" :
                  "bg-muted/40")}>
                  {r.deltaPct >= 0 ? "+" : ""}{(r.deltaPct * 100).toFixed(1)}%
                </TableCell>
                <TableCell className="text-xs italic">
                  {r.direction === "upside" ? "↑ upside" : r.direction === "downside" ? "↓ downside" : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {prePrints.length > 0 && (
          <div className="mt-4">
            <div className="text-xs font-semibold mb-2">Pre-Print snapshots ({prePrints.length})</div>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {prePrints.slice().reverse().map((pp) => (
                <div key={pp.id} className="text-[11px] border rounded p-1.5 font-mono">
                  {pp.ticker} {pp.quarter} ({pp.scenario}):
                  predicted EPS {pp.ticker === "MU" ? `$${pp.modelEps.toFixed(2)}` : `KRW${pp.modelEps.toFixed(0)}`} •
                  {" "}{new Date(pp.takenAt).toLocaleString()}
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground mt-3">
          Quarterly approximation: 25% of FY annual values. Green = upside
          surprise vs consensus; red = downside. Use Pre-Print to lock model
          output before earnings; compare actuals when they print.
        </p>
      </CardContent>
    </Card>
  );
}
