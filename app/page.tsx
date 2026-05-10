// Phase B landing page — supply + demand rollup. UI panels land in Phase D.

import { runModel, hbmFamilyTotal, hbmFamilyDemand } from "@/lib/model";
import { DEFAULT_INPUTS } from "@/data/defaults";
import { HBM_GENS, MAKERS, PRODUCTS, YEARS } from "@/data/constants";

export default function Home() {
  const out = runModel(DEFAULT_INPUTS);
  const hbmSupply = hbmFamilyTotal(out.supply.industryTotals);
  const hbmDemand = hbmFamilyDemand(out.demand.industryTotals);

  const fmt = (n: number) =>
    n >= 1e9
      ? `${(n / 1e9).toFixed(1)}B`
      : n >= 1e6
        ? `${(n / 1e6).toFixed(1)}M`
        : n >= 1e3
          ? `${(n / 1e3).toFixed(1)}k`
          : n.toFixed(0);

  return (
    <main className="container py-8 space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">Memory Cycle Model</h1>
        <p className="text-sm text-muted-foreground">
          Phase B — supply + demand engines online. ASP, P&amp;L, valuation
          ship in C/D.
        </p>
      </header>

      <section>
        <h2 className="text-lg font-medium mb-2">
          Industry supply (Gb), by product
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
        <h2 className="text-lg font-medium mb-2">
          Industry demand (Gb), by product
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
                      {fmt(out.demand.industryTotals[p][y])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium mb-2">
          HBM family — supply vs demand vs bit-effective demand
        </h2>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse">
            <thead>
              <tr className="bg-muted">
                <th className="border px-2 py-1 text-left">Series</th>
                {YEARS.map((y) => (
                  <th key={y} className="border px-2 py-1 text-right">
                    {y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border px-2 py-1">Supply</td>
                {YEARS.map((y) => (
                  <td key={y} className="border px-2 py-1 text-right font-mono">
                    {fmt(hbmSupply[y])}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border px-2 py-1">Raw demand</td>
                {YEARS.map((y) => (
                  <td key={y} className="border px-2 py-1 text-right font-mono">
                    {fmt(hbmDemand[y])}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border px-2 py-1">Bit-effective demand</td>
                {YEARS.map((y) => {
                  let v = 0;
                  for (const g of HBM_GENS) v += out.demand.bitEffectiveHBMByGen[g][y];
                  return (
                    <td key={y} className="border px-2 py-1 text-right font-mono">
                      {fmt(v)}
                    </td>
                  );
                })}
              </tr>
              <tr className="font-semibold">
                <td className="border px-2 py-1">Tightness (eff/supply)</td>
                {YEARS.map((y) => {
                  let eff = 0;
                  for (const g of HBM_GENS) eff += out.demand.bitEffectiveHBMByGen[g][y];
                  const ratio = eff / (hbmSupply[y] || 1);
                  return (
                    <td key={y} className="border px-2 py-1 text-right font-mono">
                      {ratio.toFixed(2)}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium mb-2">FY30 maker shares (supply)</h2>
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
