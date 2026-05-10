// Phase L — auto-generated investment memo. Markdown output suitable for
// rendering as HTML or copying into email.

import { runModel } from "@/lib/model";
import { buildInputs, type UIOverrides } from "@/lib/store";
import { SCENARIO_CARDS, SCENARIO_THESIS } from "@/data/presets";
import { CURRENT_PRICES } from "@/data/constants";
import type { ScenarioId } from "@/lib/types";

export function generateMemo(
  ticker: "MU" | "SK_Hynix",
  scenario: ScenarioId,
  overrides: UIOverrides,
): string {
  const out = runModel(buildInputs(scenario, overrides));
  const tv = out.valuation.byTicker[ticker];
  if (!tv) return `# ${ticker}: not configured\n`;

  const card = SCENARIO_CARDS[scenario];
  const muD = tv.results.find((r) => r.framework === "davidson_PE_FY30");
  const muM = tv.results.find((r) => r.framework === "melius_PE_FY28");
  const muH = tv.results.find((r) => r.framework === "hsbc_PB_NTM");
  const skU = tv.results.find((r) => r.framework === "ubs_PB_NTM");
  const skB = tv.results.find((r) => r.framework === "bernstein_PE_FY26");
  const skBU = tv.results.find((r) => r.framework === "bottomsup_PE_FY27");

  const block = out.pnl.perMaker[ticker === "MU" ? "Micron" : "SK_Hynix"];
  const date = new Date().toISOString().slice(0, 10);
  const cur = ticker === "MU" ? "USD" : "KRW";
  const fmt = (n: number) =>
    cur === "USD"
      ? n >= 1000 ? `$${(n / 1000).toFixed(1)}B` : `$${n.toFixed(0)}M`
      : n >= 1_000_000 ? `KRW${(n / 1_000_000).toFixed(1)}T` : `KRW${(n / 1000).toFixed(0)}B`;
  const fmtPT = (n: number) =>
    cur === "USD" ? `$${n.toFixed(0)}` : `KRW${(n / 1000).toFixed(0)}k`;

  const epsCurrent = ticker === "MU"
    ? `$${CURRENT_PRICES.MU_USD}`
    : `KRW${(CURRENT_PRICES.SK_HYNIX_KRW / 1000).toFixed(0)}k`;

  // Pick canonical PT for headline
  const headlinePT = ticker === "MU" ? muD : skU;
  const upside = ticker === "MU"
    ? (((headlinePT?.pt ?? 0) / CURRENT_PRICES.MU_USD) - 1) * 100
    : (((headlinePT?.pt ?? 0) / CURRENT_PRICES.SK_HYNIX_KRW) - 1) * 100;

  return `# ${ticker} — ${card.title}, ${date}

## TL;DR
**PT ${fmtPT(headlinePT?.pt ?? 0)}**, ${upside >= 0 ? "+" : ""}${upside.toFixed(0)}% vs current ${epsCurrent}, anchored to ${ticker === "MU" ? "Davidson 10× EPS_FY30 / 1.331" : "UBS 3.14× BVPS_FY26"} framework. Driven by ${card.cluster === "bull" ? "HBM cycle peak holding through FY30" : card.cluster === "base" ? "consensus cycle softening" : "cycle break with multiple compression"}.

## Thesis
${SCENARIO_THESIS[scenario]}

## Path to PT
- Revenue FY30: ${fmt(block.revenueTotal[2030])} (vs FY26 ${fmt(block.revenueTotal[2026])} = ${(((block.revenueTotal[2030] / block.revenueTotal[2026]) - 1) * 100).toFixed(0)}% growth)
- Weighted GM FY30: ${(block.weightedGM[2030] * 100).toFixed(1)}% (FY26: ${(block.weightedGM[2026] * 100).toFixed(1)}%)
- ${ticker === "MU" ? `EPS FY30 ${fmt(block.eps[2030] * (cur === "USD" ? 1 : 1))}` : `EPS FY26 KRW${(block.eps[2026] / 1000).toFixed(0)}k`}
- BVPS FY26 → FY30: ${fmt(block.bvpsByYear[2026])} → ${fmt(block.bvpsByYear[2030])}

## Mechanism
${card.mechanism.map((m) => `- ${m}`).join("\n")}

## Calibration anchors
${card.anchors.map((a) => `- ${a}`).join("\n")}

## Three-framework PT range
| Framework | PT |
|---|---:|
${tv.results.map((r) => `| ${r.framework} | ${fmtPT(r.pt)} |`).join("\n")}

## What to watch (lead indicators)
${card.watchFor.length > 0 ? card.watchFor.map((w) => `- ${w}`).join("\n") : "- See Calibration tab for reality-check anchors."}

## Bottom line
**${headlinePT ? fmtPT(headlinePT.pt) : "—"}** PT, ${upside.toFixed(0)}% upside, conviction ${card.cluster === "bull" ? "high" : card.cluster === "base" ? "medium" : "asymmetric (downside hedge)"}.

---
_Generated ${new Date().toISOString()} from memory-cycle-app under ${scenario}._
`;
}
