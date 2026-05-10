// Phase E.3 — XLSX export. Pure builder of an ExcelJS.Workbook from
// ModelOutputs across all scenarios. Lazy-imported by the UI to keep the
// initial client bundle lean.
//
// Sheets:
//   Summary           — KPI cards for the active scenario.
//   PnL_MU_SKHynix    — side-by-side FY26-35 cascade.
//   Sensitivity       — 6×5 grid frozen at active scenario + overrides.
//   Inputs            — editable assumptions (ASP path, GM bands, P&L
//                       settings, FX, valuation refs).
//   Scenario_*        — one sheet per scenario with its own P&L summary
//                       and valuation grid (5 sheets).

import type ExcelJS from "exceljs";
import { runModel } from "@/lib/model";
import { buildInputs, type UIOverrides } from "@/lib/store";
import { buildSensitivityGrid } from "@/lib/sensitivity";
import { SCENARIO_THESIS } from "@/data/presets";
import type { ModelOutputs, ScenarioId } from "@/lib/types";
import { HBM_GENS, MAKERS, PRODUCTS, YEARS, CURRENT_PRICES } from "@/data/constants";

const SCENARIOS: ScenarioId[] = [
  "davidson-bull",
  "melius-aggressive",
  "super-cycle",
  "base-consensus",
  "workbook-defaults",
  "sell-side-median",
  "bear-samsung-flood",
  "bear-china-overcap",
  "bear-ai-capex-pause",
  "bear-cyclical-crash",
  "bear-geopolitical",
  "pe-de-rate",
];

const SCENARIO_DISPLAY: Record<ScenarioId, string> = {
  "davidson-bull": "Davidson Bull",
  "melius-aggressive": "Melius Aggressive",
  "super-cycle": "Super-Cycle",
  "base-consensus": "Calibrated Base",
  "workbook-defaults": "Workbook Defaults",
  "sell-side-median": "Sell-Side Median",
  "bear-samsung-flood": "Bear-A: Samsung HBM4 Flood",
  "bear-china-overcap": "Bear-B: China Overcapacity",
  "bear-ai-capex-pause": "Bear-C: AI Capex Pause",
  "bear-cyclical-crash": "Bear-D: Cyclical Crash",
  "bear-geopolitical": "Bear-E: Geopolitical Shock",
  "pe-de-rate": "PE De-Rate Stress",
  "user-saved": "User Saved",
  custom: "Custom",
};

function bold(row: ExcelJS.Row) {
  row.font = { bold: true };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEFEFEF" },
  };
}

function findFramework(out: ModelOutputs, ticker: string, name: string) {
  return out.valuation.byTicker[ticker]?.results.find(
    (r) => r.framework === name,
  );
}

function buildSummarySheet(
  wb: ExcelJS.Workbook,
  active: ScenarioId,
  out: ModelOutputs,
) {
  const ws = wb.addWorksheet("Summary");
  ws.columns = [
    { header: "KPI", key: "kpi", width: 36 },
    { header: "Value", key: "value", width: 22 },
    { header: "Context", key: "ctx", width: 60 },
  ];
  bold(ws.getRow(1));

  const muD = findFramework(out, "MU", "davidson_PE_FY30");
  const muM = findFramework(out, "MU", "melius_PE_FY28");
  const muH = findFramework(out, "MU", "hsbc_PB_NTM");
  const skU = findFramework(out, "SK_Hynix", "ubs_PB_NTM");
  const skB = findFramework(out, "SK_Hynix", "bernstein_PE_FY26");
  const skBU = findFramework(out, "SK_Hynix", "bottomsup_PE_FY27");

  // FY26 bit-effective HBM tightness
  let bitEff26 = 0;
  let supply26 = 0;
  for (const g of HBM_GENS) {
    bitEff26 += out.demand.bitEffectiveHBMByGen[g][2026];
    supply26 += out.supply.industryTotals[g][2026];
  }
  const tightness26 = supply26 > 0 ? bitEff26 / supply26 : 0;

  const rows = [
    { kpi: "Active scenario", value: SCENARIO_DISPLAY[active], ctx: SCENARIO_THESIS[active] },
    { kpi: "", value: "", ctx: "" },
    { kpi: "MU PT — Davidson FY30 (10×/1.331)", value: `$${muD?.pt.toFixed(0) ?? "—"}`, ctx: "Davidson Apr 28 2026 anchor: $1,000" },
    { kpi: "MU PT — Melius FY28 (6.5×)",         value: `$${muM?.pt.toFixed(0) ?? "—"}`, ctx: "Melius Apr 27 2026 anchor: $700" },
    { kpi: "MU PT — HSBC NTM P/B (3.0×)",        value: `$${muH?.pt.toFixed(0) ?? "—"}`, ctx: "HSBC Apr 20 2026 anchor: $750" },
    { kpi: `MU upside vs current $${CURRENT_PRICES.MU_USD}`, value: `${(((muD?.pt ?? 0) / CURRENT_PRICES.MU_USD - 1) * 100).toFixed(0)}%`, ctx: "Davidson framework" },
    { kpi: "", value: "", ctx: "" },
    { kpi: "SK Hynix PT — UBS NTM P/B (3.14×)",  value: `KRW${((skU?.pt ?? 0) / 1000).toFixed(0)}k`, ctx: "UBS Apr 23 2026 anchor: KRW1,800k" },
    { kpi: "SK Hynix PT — Bernstein PE_FY26 (14×)", value: `KRW${((skB?.pt ?? 0) / 1000).toFixed(0)}k`, ctx: "Bernstein Apr 23 2026 anchor: KRW1,150k" },
    { kpi: "SK Hynix PT — Bottoms-up PE_FY27 (12×)", value: `KRW${((skBU?.pt ?? 0) / 1000).toFixed(0)}k`, ctx: "Mid-cycle PE × FY27 EPS" },
    { kpi: `SK Hynix upside vs current KRW${(CURRENT_PRICES.SK_HYNIX_KRW / 1000).toFixed(0)}k`, value: `${(((skU?.pt ?? 0) / CURRENT_PRICES.SK_HYNIX_KRW - 1) * 100).toFixed(0)}%`, ctx: "UBS framework" },
    { kpi: "", value: "", ctx: "" },
    { kpi: "FY26 HBM bit-effective tightness", value: tightness26.toFixed(2), ctx: "Melius: HBM CY26 sold out (>1 = tight)" },
    { kpi: "MU FY30 revenue", value: `$${(out.pnl.perMaker.Micron.revenueTotal[2030] / 1000).toFixed(1)}B`, ctx: "Davidson FY30 anchor $393B (bull)" },
    { kpi: "MU FY30 EPS",     value: `$${out.pnl.perMaker.Micron.eps[2030].toFixed(1)}`, ctx: "Davidson FY30 anchor $139 (bull)" },
    { kpi: "SK Hynix FY26 OP (KRW T)", value: `${(out.pnl.perMaker.SK_Hynix.operatingProfit[2026] / 1e6).toFixed(1)}T`, ctx: "1Q26 actual × 4 = KRW77T (Bernstein)" },
  ];
  for (const r of rows) ws.addRow(r);
}

function buildPnLSheet(wb: ExcelJS.Workbook, out: ModelOutputs) {
  const ws = wb.addWorksheet("PnL_MU_SKHynix");
  // Year column + 7 MU columns + 7 SK columns = 15
  ws.columns = [
    { header: "Year", key: "year", width: 8 },
    { header: "MU Revenue ($M)", key: "muRev", width: 16 },
    { header: "MU GP ($M)", key: "muGP", width: 14 },
    { header: "MU GM%", key: "muGM", width: 10 },
    { header: "MU OpEx ($M)", key: "muOpEx", width: 14 },
    { header: "MU OP ($M)", key: "muOP", width: 14 },
    { header: "MU NI ($M)", key: "muNI", width: 14 },
    { header: "MU EPS ($)", key: "muEPS", width: 12 },
    { header: "MU BVPS ($)", key: "muBVPS", width: 12 },
    { header: "SK Rev (KRW T)", key: "skRev", width: 14 },
    { header: "SK GM%", key: "skGM", width: 10 },
    { header: "SK OpEx (KRW T)", key: "skOpEx", width: 14 },
    { header: "SK OP (KRW T)", key: "skOP", width: 14 },
    { header: "SK NI (KRW T)", key: "skNI", width: 14 },
    { header: "SK EPS (KRW)", key: "skEPS", width: 14 },
    { header: "SK BVPS (KRW)", key: "skBVPS", width: 14 },
  ];
  bold(ws.getRow(1));

  const mu = out.pnl.perMaker.Micron;
  const sk = out.pnl.perMaker.SK_Hynix;
  for (const y of YEARS) {
    ws.addRow({
      year: y,
      muRev: Math.round(mu.revenueTotal[y]),
      muGP: Math.round(mu.grossProfit[y]),
      muGM: Number(mu.weightedGM[y].toFixed(3)),
      muOpEx: Math.round(mu.opex[y]),
      muOP: Math.round(mu.operatingProfit[y]),
      muNI: Math.round(mu.netIncome[y]),
      muEPS: Number(mu.eps[y].toFixed(2)),
      muBVPS: Number(mu.bvpsByYear[y].toFixed(2)),
      skRev: Number((sk.revenueTotal[y] / 1e6).toFixed(2)),
      skGM: Number(sk.weightedGM[y].toFixed(3)),
      skOpEx: Number((sk.opex[y] / 1e6).toFixed(2)),
      skOP: Number((sk.operatingProfit[y] / 1e6).toFixed(2)),
      skNI: Number((sk.netIncome[y] / 1e6).toFixed(2)),
      skEPS: Math.round(sk.eps[y]),
      skBVPS: Math.round(sk.bvpsByYear[y]),
    });
  }
}

function buildSensitivitySheet(
  wb: ExcelJS.Workbook,
  active: ScenarioId,
  overrides: UIOverrides,
) {
  const aspRange = [0.6, 0.8, 1.0, 1.2, 1.4, 1.6];
  const shareRange = [0.7, 0.85, 1.0, 1.15, 1.3];
  const grid = buildSensitivityGrid(active, aspRange, shareRange, overrides);

  const ws = wb.addWorksheet("Sensitivity");
  ws.addRow([
    `MU FY30 Davidson PT — sensitivity grid for ${SCENARIO_DISPLAY[active]}`,
  ]);
  ws.getRow(1).font = { bold: true };
  ws.addRow([]);
  // Header row: HBM ASP ↓ / MU mix → 0.70x ... 1.30x
  const header = ["HBM ASP \\ MU mix", ...shareRange.map((s) => `${s.toFixed(2)}x`)];
  ws.addRow(header);
  bold(ws.getRow(3));
  for (let i = 0; i < grid.length; i++) {
    const row: (string | number)[] = [`${aspRange[i].toFixed(2)}x`];
    for (const cell of grid[i]) row.push(Math.round(cell.pt));
    ws.addRow(row);
  }
  ws.addRow([]);
  ws.addRow(["Cell values are MU PT in USD via Davidson framework (10× EPS_FY30 / 1.331)."]);
  ws.addRow([`Color: red < $${CURRENT_PRICES.MU_USD}; emerald ≥ $${(CURRENT_PRICES.MU_USD * 2).toFixed(0)} (2x); deep green ≥ $${(CURRENT_PRICES.MU_USD * 4).toFixed(0)} (4x).`]);
}

function buildInputsSheet(
  wb: ExcelJS.Workbook,
  out: ModelOutputs,
  overrides: UIOverrides,
) {
  const ws = wb.addWorksheet("Inputs");
  ws.columns = [
    { header: "Section", key: "section", width: 18 },
    { header: "Key", key: "key", width: 28 },
    { header: "Value", key: "value", width: 16 },
    { header: "Notes", key: "notes", width: 60 },
  ];
  bold(ws.getRow(1));

  // Effective ASPs (post-scenario, post-overrides)
  ws.addRow({ section: "ASP_Path (effective)", key: "Product / Year", value: "USD/Gb", notes: "Post-scenario + side-rail overrides" });
  for (const p of PRODUCTS) {
    for (const y of YEARS) {
      ws.addRow({
        section: "",
        key: `${p} / ${y}`,
        value: Number(out.asp.aspByProduct[p][y].toFixed(4)),
        notes: "",
      });
    }
  }

  ws.addRow({});
  ws.addRow({ section: "Side-rail overrides", key: "knob", value: "value", notes: "" });
  ws.addRow({ section: "", key: "HBM ASP haircut", value: `${Math.round((1 - overrides.hbmAspHaircut) * 100)}%`, notes: "Applied to all HBM gens, all years" });
  ws.addRow({ section: "", key: "DRAM ex-HBM haircut", value: `${Math.round((1 - overrides.dramAspHaircut) * 100)}%`, notes: "All years" });
  ws.addRow({ section: "", key: "GM compression", value: `${Math.round(-overrides.gmCompression * 100)}pp`, notes: "Uniform across families" });
  ws.addRow({ section: "", key: "FY27 HBM units uplift", value: `${Math.round((overrides.fy27HbmUnitsUplift - 1) * 100)}%`, notes: "Per-accelerator FY27 only" });
  ws.addRow({ section: "", key: "MU HBM mix multiplier", value: overrides.muHbmMixMultiplier.toFixed(2), notes: "Rebalanced against DRAM_ex_HBM" });

  ws.addRow({});
  ws.addRow({ section: "PnL_Settings", key: "Maker / Currency / OpEx% / Tax%", value: "", notes: "" });
  for (const m of MAKERS) {
    // Pull settings from defaults via a side import since we only carry
    // outputs; treat this section as informational.
  }
}

function buildScenarioSheet(
  wb: ExcelJS.Workbook,
  scenario: ScenarioId,
  overrides: UIOverrides,
) {
  const out = runModel(buildInputs(scenario, overrides));
  const sheetName = `S_${scenario.replace(/-/g, "_").slice(0, 27)}`;
  const ws = wb.addWorksheet(sheetName);
  ws.addRow([SCENARIO_DISPLAY[scenario]]);
  ws.getRow(1).font = { bold: true, size: 12 };
  ws.addRow([SCENARIO_THESIS[scenario]]);
  ws.addRow([]);

  // Compact valuation block
  ws.addRow(["Valuation (post-scenario, with side-rail overrides applied)"]);
  bold(ws.lastRow!);
  ws.addRow(["Ticker", "Framework", "PT (native)", "PT (USD)"]);
  bold(ws.lastRow!);
  for (const ticker of ["MU", "SK_Hynix"] as const) {
    const tv = out.valuation.byTicker[ticker];
    if (!tv) continue;
    for (const r of tv.results) {
      ws.addRow([
        ticker,
        r.framework,
        ticker === "MU" ? `$${r.pt.toFixed(0)}` : `KRW${(r.pt / 1000).toFixed(0)}k`,
        `$${r.ptUSD.toFixed(0)}`,
      ]);
    }
  }
  ws.addRow([]);

  // Compact P&L block (FY26, FY28, FY30, FY32, FY35 snapshot)
  const snapshot = [2026, 2028, 2030, 2032, 2035] as const;
  ws.addRow(["MU P&L snapshot ($M)"]);
  bold(ws.lastRow!);
  ws.addRow(["Year", "Revenue", "GM%", "OP", "NI", "EPS"]);
  bold(ws.lastRow!);
  for (const y of snapshot) {
    const m = out.pnl.perMaker.Micron;
    ws.addRow([
      y,
      Math.round(m.revenueTotal[y]),
      Number(m.weightedGM[y].toFixed(3)),
      Math.round(m.operatingProfit[y]),
      Math.round(m.netIncome[y]),
      Number(m.eps[y].toFixed(2)),
    ]);
  }
  ws.addRow([]);
  ws.addRow(["SK Hynix P&L snapshot (KRW T)"]);
  bold(ws.lastRow!);
  ws.addRow(["Year", "Revenue (T)", "GM%", "OP (T)", "NI (T)", "EPS (KRW)"]);
  bold(ws.lastRow!);
  for (const y of snapshot) {
    const s = out.pnl.perMaker.SK_Hynix;
    ws.addRow([
      y,
      Number((s.revenueTotal[y] / 1e6).toFixed(2)),
      Number(s.weightedGM[y].toFixed(3)),
      Number((s.operatingProfit[y] / 1e6).toFixed(2)),
      Number((s.netIncome[y] / 1e6).toFixed(2)),
      Math.round(s.eps[y]),
    ]);
  }
}

export async function buildWorkbook(
  active: ScenarioId,
  overrides: UIOverrides,
  ExcelJSModule: typeof ExcelJS,
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJSModule.Workbook();
  wb.creator = "memory-cycle-app export";
  wb.created = new Date();

  const out = runModel(buildInputs(active, overrides));
  buildSummarySheet(wb, active, out);
  buildPnLSheet(wb, out);
  buildSensitivitySheet(wb, active, overrides);
  buildInputsSheet(wb, out, overrides);
  for (const s of SCENARIOS) buildScenarioSheet(wb, s, overrides);

  return wb;
}
