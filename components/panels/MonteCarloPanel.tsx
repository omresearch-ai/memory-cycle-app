"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, ReferenceLine,
} from "recharts";
import { runMonteCarlo, type MCResult, STRESS_TESTS } from "@/lib/montecarlo";
import { runModel } from "@/lib/model";
import { buildInputs, useAppStore } from "@/lib/store";
import { CURRENT_PRICES } from "@/data/constants";

function buildHistogram(data: Float64Array, bins = 30) {
  const arr = Array.from(data);
  const min = Math.min(...arr);
  const max = Math.max(...arr);
  const w = (max - min) / bins;
  const out: { mid: number; count: number }[] = [];
  for (let i = 0; i < bins; i++) {
    const lo = min + i * w;
    const hi = lo + w;
    const count = arr.filter((v) => v >= lo && v < hi).length;
    out.push({ mid: lo + w / 2, count });
  }
  return out;
}

export function MonteCarloPanel() {
  const overrides = useAppStore((s) => s.overrides);
  const [result, setResult] = useState<MCResult | null>(null);
  const [running, setRunning] = useState(false);
  const [iterations, setIterations] = useState(1000);

  function runSim() {
    setRunning(true);
    // Run on next tick so UI updates first.
    setTimeout(() => {
      const t0 = performance.now();
      const r = runMonteCarlo({ iterations, seed: 1234 });
      const elapsed = performance.now() - t0;
      console.log(`MC ${iterations} iters in ${elapsed.toFixed(0)}ms`);
      setResult(r);
      setRunning(false);
    }, 0);
  }

  function runStress(id: string) {
    const test = STRESS_TESTS.find((t) => t.id === id);
    if (!test) return;
    const before = runModel(buildInputs("base-consensus", overrides));
    const after = runModel(buildInputs("base-consensus", test.apply(overrides)));
    const beforePT = before.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    const afterPT = after.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    alert(
      `${test.label}\n${test.thesis}\n\n` +
        `MU PT: $${beforePT.toFixed(0)} → $${afterPT.toFixed(0)}  ` +
        `(${(((afterPT / beforePT) - 1) * 100).toFixed(0)}%)`,
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Monte Carlo — distributions over inputs → MU/SK Hynix PT</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 mb-4 text-xs">
            <span className="text-muted-foreground">Iterations:</span>
            {[100, 1000, 5000, 10000].map((n) => (
              <Button
                key={n}
                size="sm"
                variant={iterations === n ? "default" : "outline"}
                onClick={() => setIterations(n)}
                className="h-6 text-xs px-2"
              >
                {n}
              </Button>
            ))}
            <Button size="sm" onClick={runSim} disabled={running} className="ml-2 text-xs">
              {running ? "Running…" : "Run simulation"}
            </Button>
          </div>

          {result && (
            <>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="border rounded-md p-3 bg-muted/40">
                  <div className="text-xs font-semibold mb-1">MU PT distribution ($)</div>
                  <div className="text-[11px] font-mono text-muted-foreground">
                    p5 ${result.stats.mu.p5.toFixed(0)} • p50 ${result.stats.mu.p50.toFixed(0)} • p95 ${result.stats.mu.p95.toFixed(0)}
                  </div>
                  <div style={{ height: 140 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={buildHistogram(result.muPTs)}>
                        <XAxis dataKey="mid" tick={{ fontSize: 9 }} tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
                        <YAxis tick={{ fontSize: 9 }} />
                        <Tooltip formatter={(v: number) => v} contentStyle={{ fontSize: 11 }} />
                        <Bar dataKey="count" fill="#3b82f6" />
                        <ReferenceLine x={result.stats.mu.p50} stroke="#10b981" strokeDasharray="3 3" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="border rounded-md p-3 bg-muted/40">
                  <div className="text-xs font-semibold mb-1">SK Hynix PT distribution (KRW)</div>
                  <div className="text-[11px] font-mono text-muted-foreground">
                    p5 KRW{(result.stats.sk.p5 / 1000).toFixed(0)}k • p50 KRW{(result.stats.sk.p50 / 1000).toFixed(0)}k • p95 KRW{(result.stats.sk.p95 / 1000).toFixed(0)}k
                  </div>
                  <div style={{ height: 140 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={buildHistogram(result.skPTs)}>
                        <XAxis dataKey="mid" tick={{ fontSize: 9 }} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
                        <YAxis tick={{ fontSize: 9 }} />
                        <Tooltip contentStyle={{ fontSize: 11 }} />
                        <Bar dataKey="count" fill="#8b5cf6" />
                        <ReferenceLine x={result.stats.sk.p50} stroke="#10b981" strokeDasharray="3 3" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="border rounded-md p-3 bg-muted/40 mb-4">
                <div className="text-xs font-semibold mb-1">
                  MU vs SK Hynix scatter (correlation = {result.stats.correlation.toFixed(2)})
                </div>
                <div style={{ height: 200 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart>
                      <XAxis type="number" dataKey="mu" name="MU PT" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
                      <YAxis type="number" dataKey="sk" name="SK Hynix PT" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
                      <Tooltip contentStyle={{ fontSize: 11 }} />
                      <Scatter
                        data={Array.from({ length: result.iterations }, (_, i) => ({
                          mu: result.muPTs[i], sk: result.skPTs[i],
                        }))}
                        fill="#06b6d4"
                        opacity={0.4}
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="border rounded p-2">
                  <div className="text-muted-foreground">P(MU &gt; ${CURRENT_PRICES.MU_USD})</div>
                  <div className="text-lg font-bold">{(result.stats.probMuOverCurrent * 100).toFixed(1)}%</div>
                </div>
                <div className="border rounded p-2">
                  <div className="text-muted-foreground">P(MU &gt; $500)</div>
                  <div className="text-lg font-bold">{(result.stats.probMuOver500 * 100).toFixed(1)}%</div>
                </div>
                <div className="border rounded p-2">
                  <div className="text-muted-foreground">P(MU &gt; $1,000)</div>
                  <div className="text-lg font-bold">{(result.stats.probMuOver1000 * 100).toFixed(1)}%</div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stress Test Generator</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {STRESS_TESTS.map((t) => (
              <button
                key={t.id}
                onClick={() => runStress(t.id)}
                className="text-left border rounded-md p-2 hover:bg-accent transition-colors"
              >
                <div className="font-medium text-xs">{t.label}</div>
                <div className="text-[10px] text-muted-foreground">{t.thesis}</div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
