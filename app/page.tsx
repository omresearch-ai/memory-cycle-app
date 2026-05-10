// Phase A landing page — shows the supply-side rollup so the EUV-to-bit
// engine is visible end-to-end. UI panels land in Phase D.

import { runModel } from "@/lib/model";
import { DEFAULT_INPUTS } from "@/data/defaults";
import { MAKERS, PRODUCTS, YEARS } from "@/data/constants";

export default function Home() {
  const out = runModel(DEFAULT_INPUTS);
  const fmt = (n: number) =>
    n >= 1e9
      ? `${(n / 1e9).toFixed(1)}B`
      : n >= 1e6
        ? `${(n / 1e6).toFixed(1)}M`
        : n >= 1e3
          ? `${(n / 1e3).toFixed(1)}k`
          : n.toFixed(0);

  return (
    <main className="container py-8 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Memory Cycle Model</h1>
        <p className="text-sm text-muted-foreground">
          Phase A — supply engine online. Demand, ASP, P&amp;L, valuation
          ship in B/C/D.
        </p>
      </header>

      <section>
        <h2 className="text-lg font-medium mb-2">
          Industry totals (Gb), by product
        </h2>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse">
            <thead>
              <tr className="bg-muted">
                <th className="border px-2 py-1 text-left">Product</th>
                {YEARS.map((y) => (
                  <th key={y} className="border px-2 py-1 text-right">
                    {y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PRODUCTS.map((p) => (
                <tr key={p}>
                  <td className="border px-2 py-1 font-mono">{p}</td>
                  {YEARS.map((y) => (
                    <td key={y} className="border px-2 py-1 text-right font-mono">
                      {fmt(out.supply.industryTotals[p][y])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium mb-2">FY30 maker shares</h2>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse">
            <thead>
              <tr className="bg-muted">
                <th className="border px-2 py-1 text-left">Maker</th>
                {PRODUCTS.map((p) => (
                  <th key={p} className="border px-2 py-1 text-right">
                    {p}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MAKERS.map((m) => (
                <tr key={m}>
                  <td className="border px-2 py-1 font-mono">{m}</td>
                  {PRODUCTS.map((p) => (
                    <td key={p} className="border px-2 py-1 text-right font-mono">
                      {(out.supply.perMakerShares[p][m][2030] * 100).toFixed(1)}%
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
