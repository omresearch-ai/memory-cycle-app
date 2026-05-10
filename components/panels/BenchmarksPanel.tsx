"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { useAppStore } from "@/lib/store";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import {
  BROKER_ESTIMATES, HISTORICAL_CYCLES, PEER_READS, CONSENSUS_DRIFT,
} from "@/lib/benchmarks";

const FLAG_CLASS = {
  bull: "bg-emerald-100 text-emerald-900",
  base: "bg-amber-100 text-amber-900",
  bear: "bg-red-100 text-red-900",
};

export function BenchmarksPanel() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);

  const muModelPT = useMemo(() => {
    const o = runModel(buildInputs(scenario, overrides));
    return o.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
  }, [scenario, overrides]);

  const skModelPT = useMemo(() => {
    const o = runModel(buildInputs(scenario, overrides));
    return o.valuation.byTicker.SK_Hynix?.results.find(
      (r) => r.framework === "ubs_PB_NTM",
    )?.pt ?? 0;
  }, [scenario, overrides]);

  const consDriftMu = CONSENSUS_DRIFT.filter((c) => c.ticker === "MU").map((c) => ({
    date: c.date, eps: c.fy26Eps,
  }));
  const consDriftSk = CONSENSUS_DRIFT.filter((c) => c.ticker === "SK_Hynix").map((c) => ({
    date: c.date, eps: c.fy26Eps,
  }));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>
            Broker Triangulation — model vs street (active scenario {scenario})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Broker</TableHead>
                <TableHead>Ticker</TableHead>
                <TableHead className="text-right">PT</TableHead>
                <TableHead>Methodology</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Flag</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {BROKER_ESTIMATES.map((b, i) => (
                <TableRow key={i}>
                  <TableCell className="font-mono text-xs">{b.broker}</TableCell>
                  <TableCell className="font-mono text-xs">{b.ticker}</TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {b.currency === "USD" ? `$${b.pt.toLocaleString()}` : `KRW${(b.pt / 1000).toFixed(0)}k`}
                  </TableCell>
                  <TableCell className="text-[11px]">{b.methodology}</TableCell>
                  <TableCell className="font-mono text-[10px]">{b.date}</TableCell>
                  <TableCell>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${FLAG_CLASS[b.flag]}`}>
                      {b.flag}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/30 font-semibold">
                <TableCell className="font-mono text-xs">Model</TableCell>
                <TableCell className="font-mono text-xs">MU</TableCell>
                <TableCell className="text-right font-mono text-xs">
                  ${muModelPT.toFixed(0)}
                </TableCell>
                <TableCell className="text-[11px]">
                  Davidson framework on active scenario
                </TableCell>
                <TableCell className="font-mono text-[10px]">today</TableCell>
                <TableCell />
              </TableRow>
              <TableRow className="bg-muted/30 font-semibold">
                <TableCell className="font-mono text-xs">Model</TableCell>
                <TableCell className="font-mono text-xs">SK_Hynix</TableCell>
                <TableCell className="text-right font-mono text-xs">
                  KRW{(skModelPT / 1000).toFixed(0)}k
                </TableCell>
                <TableCell className="text-[11px]">
                  UBS framework on active scenario
                </TableCell>
                <TableCell className="font-mono text-[10px]">today</TableCell>
                <TableCell />
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Consensus Drift — FY26 EPS over time</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-semibold mb-1">MU FY26 EPS consensus ($)</div>
              <div style={{ height: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={consDriftMu}>
                    <XAxis dataKey="date" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 9 }} />
                    <Tooltip contentStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="eps" stroke="#3b82f6" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold mb-1">SK Hynix FY26 EPS (KRW)</div>
              <div style={{ height: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={consDriftSk}>
                    <XAxis dataKey="date" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 9 }} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip contentStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="eps" stroke="#a855f7" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historical Cycle Reference Points</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cycle</TableHead>
                <TableHead>Trough</TableHead>
                <TableHead>Peak</TableHead>
                <TableHead>ASP</TableHead>
                <TableHead>MU stock</TableHead>
                <TableHead>Catalyst</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {HISTORICAL_CYCLES.map((c, i) => (
                <TableRow key={i}>
                  <TableCell className="font-mono text-xs">{c.name}</TableCell>
                  <TableCell className="font-mono text-[10px]">{c.trough}</TableCell>
                  <TableCell className="font-mono text-[10px]">{c.peak}</TableCell>
                  <TableCell className="text-[10px]">{c.aspMagnitude}</TableCell>
                  <TableCell className="text-[10px]">{c.muStockPeak}</TableCell>
                  <TableCell className="text-[10px] text-muted-foreground">{c.catalyst}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Peer Cross-Read</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticker</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Latest Quarter</TableHead>
                <TableHead>Signal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PEER_READS.map((p) => (
                <TableRow key={p.ticker}>
                  <TableCell className="font-mono text-xs">{p.ticker}</TableCell>
                  <TableCell className="text-[11px]">{p.category}</TableCell>
                  <TableCell className="text-[10px]">{p.latestQtr}</TableCell>
                  <TableCell className="text-[10px] text-muted-foreground">{p.signal}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
