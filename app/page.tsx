// Phase C landing page — supply + demand + tightness + valuation rollup.
// Three scenarios shown side-by-side. UI panels with edit controls land in D.

import { runModel, hbmFamilyTotal, hbmFamilyDemand } from "@/lib/model";
import { DEFAULT_INPUTS } from "@/data/defaults";
import { HBM_GENS, MAKERS, PRODUCTS, YEARS } from "@/data/constants";
import type { ModelInputs, ScenarioId } from "@/lib/types";

const SCENARIOS: ScenarioId[] = [
  "davidson-bull",
  "base-consensus",
  "cyclical-bear",
];

const SCENARIO_LABELS: Record<ScenarioId, string> = {
  "davidson-bull": "Davidson bull",
  "base-consensus": "Base (consensus)",
  "cyclical-bear": "Cyclical bear",
  custom: "Custom",
};

function withScenario(scenario: ScenarioId): ModelInputs {
  return { ...DEFAULT_INPUTS, scenario };
}

const fmtUSD = (n: number) =>
  n >= 1000
    ? `$${(n / 1000).toFixed(1)}B`
    : `$${n.toFixed(0)}M`;

const fmtKRW = (n: number) =>
  n >= 1_000_000
    ? `KRW${(n / 1_000_000).toFixed(2)}M`
    : `KRW${(n / 1000).toFixed(0)}k`;

const fmtBits = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : `${(n / 1e6).toFixed(1)}M`;

export default function Home() {
  const base = runModel(withScenario("base-consensus"));
  const hbmSupply = hbmFamilyTotal(base.supply.industryTotals);
  const hbmDemand = hbmFamilyDemand(base.demand.industryTotals);

  const scenarioRuns = SCENARIOS.map((s) => ({
    scenario: s,
    out: runModel(withScenario(s)),
  }));

  return (
    <main className="container py-8 space-y-10">
      <header>
        <h1 className="text-2xl font-semibold">Memory Cycle Model</h1>
        <p className="text-sm text-muted-foreground">
          Phase C — supply + demand + ASP/P&amp;L + valuation. UI panels in D.
        </p>
      </header>

      <section>
        <h2 className="text-lg font-medium mb-2">
          MU + SK Hynix valuation across scenarios
        </h2>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse">
            <thead>
              <tr className="bg-muted">
                <th className="border px-2 py-1">Ticker</th>
                <th className="border px-2 py-1">Framework</th>
                {SCENARIOS.map((s) => (
                  <th key={s} className="border px-2 py-1 text-right">
                    {SCENARIO_LABELS[s]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(["MU", "SK_Hynix"] as const).map((ticker) =>
                base.valuation.byTicker[ticker]?.results.map((r) => (
                  <tr key={`${ticker}-${r.framework}`}>
                    <td className="border px-2 py-1 font-mono">{ticker}</td>
                    <td className="border px-2 py-1 font-mono">{r.framework}</td>
                    {scenarioRuns.map(({ scenario, out }) => {
                      const tv = out.valuation.byTicker[ticker];
                      const result = tv?.results.find(
                        (x) => x.framework === r.framework,
                      );
                      const pt = result?.pt ?? 0;
                      const ptUsd = result?.ptUSD ?? 0;
                      return (
                        <td
                          key={scenario}
                          className="border px-2 py-1 text-right font-mono"
                        >
                          {ticker === "MU"
                            ? `$${pt.toFixed(0)}`
                            : `${fmtKRW(pt)} ($${ptUsd.toFixed(0)})`}
                        </td>
                      );
                    })}
                  </tr>
                )),
              )}
              {(["MU", "SK_Hynix"] as const).map((ticker) => (
                <tr key={`${ticker}-range`} className="bg-muted/30 font-semibold">
                  <td className="border px-2 py-1 font-mono">{ticker}</td>
                  <td className="border px-2 py-1">range (median)</td>
                  {scenarioRuns.map(({ scenario, out }) => {
                    const tv = out.valuation.byTicker[ticker];
                    if (!tv)
                      return (
                        <td key={scenario} className="border px-2 py-1" />
                      );
                    return (
                      <td
                        key={scenario}
                        className="border px-2 py-1 text-right font-mono"
                      >
                        {ticker === "MU"
                          ? `$${tv.range.base.toFixed(0)}`
                          : fmtKRW(tv.range.base)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium mb-2">
          MU + SK Hynix P&amp;L (base scenario)
        </h2>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse">
            <thead>
              <tr className="bg-muted">
                <th className="border px-2 py-1">Maker</th>
                <th className="border px-2 py-1">Metric</th>
                {YEARS.map((y) => (
                  <th key={y} className="border px-2 py-1 text-right">
                    {y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(["Micron", "SK_Hynix"] as const).map((m) => (
                <>
                  <tr key={`${m}-rev`}>
                    <td className="border px-2 py-1 font-mono">{m}</td>
                    <td className="border px-2 py-1">Revenue</td>
                    {YEARS.map((y) => (
                      <td
                        key={y}
                        className="border px-2 py-1 text-right font-mono"
                      >
                        {m === "Micron"
                          ? fmtUSD(base.pnl.perMaker[m].revenueTotal[y])
                          : fmtKRW(
                              base.pnl.perMaker[m].revenueTotal[y] * 1e6,
                            )}
                      </td>
                    ))}
                  </tr>
                  <tr key={`${m}-gm`}>
                    <td className="border px-2 py-1 font-mono"></td>
                    <td className="border px-2 py-1">GM%</td>
                    {YEARS.map((y) => (
                      <td
                        key={y}
                        className="border px-2 py-1 text-right font-mono"
                      >
                        {(base.pnl.perMaker[m].weightedGM[y] * 100).toFixed(1)}%
                      </td>
                    ))}
                  </tr>
                  <tr key={`${m}-eps`}>
                    <td className="border px-2 py-1 font-mono"></td>
                    <td className="border px-2 py-1">EPS</td>
                    {YEARS.map((y) => (
                      <td
                        key={y}
                        className="border px-2 py-1 text-right font-mono"
                      >
                        {m === "Micron"
                          ? `$${base.pnl.perMaker[m].eps[y].toFixed(1)}`
                          : `KRW${(base.pnl.perMaker[m].eps[y] / 1000).toFixed(0)}k`}
                      </td>
                    ))}
                  </tr>
                </>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium mb-2">
          HBM family — supply vs demand vs bit-effective
        </h2>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse">
            <thead>
              <tr className="bg-muted">
                <th className="border px-2 py-1">Series</th>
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
                    {fmtBits(hbmSupply[y])}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border px-2 py-1">Raw demand</td>
                {YEARS.map((y) => (
                  <td key={y} className="border px-2 py-1 text-right font-mono">
                    {fmtBits(hbmDemand[y])}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border px-2 py-1">Bit-effective demand</td>
                {YEARS.map((y) => {
                  let v = 0;
                  for (const g of HBM_GENS)
                    v += base.demand.bitEffectiveHBMByGen[g][y];
                  return (
                    <td
                      key={y}
                      className="border px-2 py-1 text-right font-mono"
                    >
                      {fmtBits(v)}
                    </td>
                  );
                })}
              </tr>
              <tr className="font-semibold">
                <td className="border px-2 py-1">Tightness (eff/supply)</td>
                {YEARS.map((y) => {
                  let eff = 0;
                  for (const g of HBM_GENS)
                    eff += base.demand.bitEffectiveHBMByGen[g][y];
                  const ratio = eff / (hbmSupply[y] || 1);
                  return (
                    <td
                      key={y}
                      className="border px-2 py-1 text-right font-mono"
                    >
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
                    <td
                      key={p}
                      className="border px-2 py-1 text-right font-mono"
                    >
                      {(
                        base.supply.perMakerShares[p][m][2030] * 100
                      ).toFixed(1)}
                      %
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
