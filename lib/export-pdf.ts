// Phase E.4 — PDF export. Lazy-imported by the UI to keep jspdf out of the
// initial client bundle. Produces a 4-page deck:
//   Page 1 — Header + thesis + Summary KPIs + MU / SK Hynix valuation
//   Page 2 — Sensitivity grid + cross-scenario PT comparison
//   Page 3 — Per-maker P&L cascade FY26-35
//   Page 4 — Per-scenario summary table (all 5 scenarios)

import type jsPDFType from "jspdf";
import type { ApplyAutoTableType } from "./export-pdf-types";
import { runModel } from "@/lib/model";
import { buildInputs, type UIOverrides } from "@/lib/store";
import { buildSensitivityGrid } from "@/lib/sensitivity";
import { SCENARIO_THESIS } from "@/data/presets";
import type { ModelOutputs, ScenarioId } from "@/lib/types";
import { HBM_GENS, YEARS, CURRENT_PRICES } from "@/data/constants";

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

function findFramework(out: ModelOutputs, ticker: string, name: string) {
  return out.valuation.byTicker[ticker]?.results.find(
    (r) => r.framework === name,
  );
}

function fmtKRW(n: number): string {
  return n >= 1_000_000
    ? `KRW${(n / 1_000_000).toFixed(2)}M`
    : `KRW${(n / 1000).toFixed(0)}k`;
}

interface Page {
  doc: jsPDFType;
  autoTable: ApplyAutoTableType;
  cursorY: number;
}

function header(p: Page, title: string, subtitle?: string) {
  p.doc.setFont("helvetica", "bold");
  p.doc.setFontSize(14);
  p.doc.text(title, 14, p.cursorY);
  p.cursorY += 6;
  if (subtitle) {
    p.doc.setFont("helvetica", "normal");
    p.doc.setFontSize(9);
    p.doc.setTextColor(80);
    // Wrap subtitle if too long.
    const lines = p.doc.splitTextToSize(subtitle, 180);
    p.doc.text(lines, 14, p.cursorY);
    p.cursorY += 4 * lines.length + 2;
    p.doc.setTextColor(0);
  }
}

function buildPage1Summary(p: Page, active: ScenarioId, out: ModelOutputs) {
  // Title block.
  p.doc.setFont("helvetica", "bold");
  p.doc.setFontSize(16);
  p.doc.text("Memory Cycle Model", 14, 18);
  p.doc.setFontSize(11);
  p.doc.setTextColor(80);
  p.doc.text(
    `${SCENARIO_DISPLAY[active]}  •  ${new Date().toISOString().slice(0, 10)}`,
    14,
    24,
  );
  p.doc.setTextColor(0);
  p.doc.setFont("helvetica", "normal");
  p.doc.setFontSize(9);
  const thesis = p.doc.splitTextToSize(`Thesis: ${SCENARIO_THESIS[active]}`, 180);
  p.doc.text(thesis, 14, 30);

  p.cursorY = 30 + 4 * thesis.length + 4;

  // Summary KPIs
  const muD = findFramework(out, "MU", "davidson_PE_FY30");
  const muM = findFramework(out, "MU", "melius_PE_FY28");
  const muH = findFramework(out, "MU", "hsbc_PB_NTM");
  const skU = findFramework(out, "SK_Hynix", "ubs_PB_NTM");
  const skB = findFramework(out, "SK_Hynix", "bernstein_PE_FY26");
  const skBU = findFramework(out, "SK_Hynix", "bottomsup_PE_FY27");

  let bitEff26 = 0,
    supply26 = 0;
  for (const g of HBM_GENS) {
    bitEff26 += out.demand.bitEffectiveHBMByGen[g][2026];
    supply26 += out.supply.industryTotals[g][2026];
  }
  const tightness26 = supply26 > 0 ? bitEff26 / supply26 : 0;

  header(p, "Key metrics");
  p.autoTable(p.doc, {
    startY: p.cursorY,
    head: [["KPI", "Value", "Anchor / source"]],
    body: [
      ["MU PT — Davidson FY30", `$${muD?.pt.toFixed(0)}`, "$1,000 (Apr 28 2026)"],
      ["MU PT — Melius FY28", `$${muM?.pt.toFixed(0)}`, "$700 (Apr 27 2026)"],
      ["MU PT — HSBC NTM P/B", `$${muH?.pt.toFixed(0)}`, "$750 (Apr 20 2026)"],
      [
        `MU upside vs $${CURRENT_PRICES.MU_USD}`,
        `${(((muD?.pt ?? 0) / CURRENT_PRICES.MU_USD - 1) * 100).toFixed(0)}%`,
        "Davidson framework",
      ],
      ["SK Hynix PT — UBS P/B NTM", fmtKRW(skU?.pt ?? 0), "KRW1,800k (Apr 23 2026)"],
      ["SK Hynix PT — Bernstein FY26", fmtKRW(skB?.pt ?? 0), "KRW1,150k (Apr 23 2026)"],
      ["SK Hynix PT — Bottoms-up FY27", fmtKRW(skBU?.pt ?? 0), "12× FY27 EPS"],
      [
        `SK Hynix upside vs KRW${(CURRENT_PRICES.SK_HYNIX_KRW / 1000).toFixed(0)}k`,
        `${(((skU?.pt ?? 0) / CURRENT_PRICES.SK_HYNIX_KRW - 1) * 100).toFixed(0)}%`,
        "UBS framework",
      ],
      ["FY26 HBM bit-effective tightness", tightness26.toFixed(2), "Melius: HBM CY26 sold out"],
      [
        "MU FY30 revenue",
        `$${(out.pnl.perMaker.Micron.revenueTotal[2030] / 1000).toFixed(1)}B`,
        "Davidson bull anchor $393B",
      ],
      [
        "MU FY30 EPS",
        `$${out.pnl.perMaker.Micron.eps[2030].toFixed(1)}`,
        "Davidson bull anchor $139",
      ],
      [
        "SK Hynix FY26 OP",
        `KRW${(out.pnl.perMaker.SK_Hynix.operatingProfit[2026] / 1e6).toFixed(1)}T`,
        "1Q26 ann. = KRW77T (Bernstein)",
      ],
    ],
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [60, 60, 60], textColor: 255 },
    columnStyles: { 0: { cellWidth: 75 }, 1: { cellWidth: 35 }, 2: { cellWidth: 80 } },
  });
}

function buildPage2Sensitivity(
  p: Page,
  active: ScenarioId,
  overrides: UIOverrides,
) {
  p.doc.addPage();
  p.cursorY = 18;
  header(
    p,
    `Sensitivity — ${SCENARIO_DISPLAY[active]}`,
    "MU FY30 Davidson PT under HBM ASP × MU HBM mix.  Anchored to active scenario; side-rail overrides are stacked.",
  );

  const aspRange = [0.6, 0.8, 1.0, 1.2, 1.4, 1.6];
  const shareRange = [0.7, 0.85, 1.0, 1.15, 1.3];
  const grid = buildSensitivityGrid(active, aspRange, shareRange, overrides);

  const head = [
    ["HBM ASP \\ MU mix", ...shareRange.map((s) => `${s.toFixed(2)}x`)],
  ];
  const body = grid.map((row, i) => [
    `${aspRange[i].toFixed(2)}x`,
    ...row.map((c) => `$${c.pt.toFixed(0)}`),
  ]);
  p.autoTable(p.doc, {
    startY: p.cursorY,
    head,
    body,
    styles: { fontSize: 9, cellPadding: 2, halign: "right" },
    headStyles: { fillColor: [60, 60, 60], textColor: 255 },
    columnStyles: { 0: { fontStyle: "bold", halign: "left" } },
    didParseCell: (data: unknown) => {
      const d = data as {
        section: string;
        column: { index: number };
        cell: { text: string | string[]; styles: Record<string, unknown> };
      };
      if (d.section !== "body" || d.column.index === 0) return;
      const txt = String(d.cell.text);
      const v = Number(txt.replace(/[^0-9.]/g, ""));
      if (v >= 520) d.cell.styles.fillColor = [200, 240, 200];
      else if (v >= 260) d.cell.styles.fillColor = [232, 245, 232];
      else if (v < CURRENT_PRICES.MU_USD) d.cell.styles.fillColor = [250, 220, 220];
      else d.cell.styles.fillColor = [255, 245, 220];
    },
  });

  // Cross-scenario comparison
  p.cursorY = (p.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  header(p, "Cross-scenario PT (current overrides applied)");
  const rows: (string | number)[][] = [];
  for (const s of SCENARIOS) {
    const o = runModel(buildInputs(s, overrides));
    const muD = findFramework(o, "MU", "davidson_PE_FY30");
    const muM = findFramework(o, "MU", "melius_PE_FY28");
    const skU = findFramework(o, "SK_Hynix", "ubs_PB_NTM");
    const skB = findFramework(o, "SK_Hynix", "bernstein_PE_FY26");
    rows.push([
      SCENARIO_DISPLAY[s],
      `$${muD?.pt.toFixed(0)}`,
      `$${muM?.pt.toFixed(0)}`,
      fmtKRW(skU?.pt ?? 0),
      fmtKRW(skB?.pt ?? 0),
    ]);
  }
  p.autoTable(p.doc, {
    startY: p.cursorY,
    head: [
      [
        "Scenario",
        "MU Davidson",
        "MU Melius",
        "SK UBS",
        "SK Bernstein",
      ],
    ],
    body: rows,
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [60, 60, 60], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 60, fontStyle: "bold" },
      1: { cellWidth: 30, halign: "right" },
      2: { cellWidth: 30, halign: "right" },
      3: { cellWidth: 32, halign: "right" },
      4: { cellWidth: 32, halign: "right" },
    },
  });
}

function buildPage3PnL(p: Page, active: ScenarioId, out: ModelOutputs) {
  p.doc.addPage();
  p.cursorY = 18;
  header(
    p,
    `MU + SK Hynix P&L — ${SCENARIO_DISPLAY[active]}`,
    "FY26-35 cascade.  MU values in $M / $.  SK Hynix values in KRW T / KRW.",
  );

  const mu = out.pnl.perMaker.Micron;
  const sk = out.pnl.perMaker.SK_Hynix;
  const head = [
    [
      "Year",
      "MU Rev ($M)",
      "MU GM%",
      "MU OP ($M)",
      "MU EPS ($)",
      "SK Rev (T)",
      "SK GM%",
      "SK OP (T)",
      "SK EPS (KRW)",
    ],
  ];
  const body = YEARS.map((y) => [
    String(y),
    Math.round(mu.revenueTotal[y]).toLocaleString(),
    `${(mu.weightedGM[y] * 100).toFixed(1)}%`,
    Math.round(mu.operatingProfit[y]).toLocaleString(),
    `$${mu.eps[y].toFixed(1)}`,
    (sk.revenueTotal[y] / 1e6).toFixed(1),
    `${(sk.weightedGM[y] * 100).toFixed(1)}%`,
    (sk.operatingProfit[y] / 1e6).toFixed(1),
    Math.round(sk.eps[y]).toLocaleString(),
  ]);
  p.autoTable(p.doc, {
    startY: p.cursorY,
    head,
    body,
    styles: { fontSize: 8, cellPadding: 1.5, halign: "right" },
    headStyles: { fillColor: [60, 60, 60], textColor: 255 },
    columnStyles: {
      0: { fontStyle: "bold", halign: "left", cellWidth: 14 },
      1: { cellWidth: 26 },
      2: { cellWidth: 18 },
      3: { cellWidth: 26 },
      4: { cellWidth: 22 },
      5: { cellWidth: 22 },
      6: { cellWidth: 18 },
      7: { cellWidth: 22 },
      8: { cellWidth: 26 },
    },
  });
}

function buildPage4Scenarios(p: Page, overrides: UIOverrides) {
  p.doc.addPage();
  p.cursorY = 18;
  header(
    p,
    "All scenarios — head-to-head",
    "Each row is a full model run with the active side-rail overrides applied.",
  );

  const rows = SCENARIOS.map((s) => {
    const o = runModel(buildInputs(s, overrides));
    const muD = findFramework(o, "MU", "davidson_PE_FY30")?.pt ?? 0;
    const muM = findFramework(o, "MU", "melius_PE_FY28")?.pt ?? 0;
    const muH = findFramework(o, "MU", "hsbc_PB_NTM")?.pt ?? 0;
    const skU = findFramework(o, "SK_Hynix", "ubs_PB_NTM")?.pt ?? 0;
    const skB = findFramework(o, "SK_Hynix", "bernstein_PE_FY26")?.pt ?? 0;
    const eps30 = o.pnl.perMaker.Micron.eps[2030];
    const eps28 = o.pnl.perMaker.Micron.eps[2028];
    const rev30 = o.pnl.perMaker.Micron.revenueTotal[2030];
    return [
      SCENARIO_DISPLAY[s],
      `$${rev30 >= 1000 ? (rev30 / 1000).toFixed(1) + "B" : rev30.toFixed(0) + "M"}`,
      `$${eps28.toFixed(0)}`,
      `$${eps30.toFixed(0)}`,
      `$${muD.toFixed(0)}`,
      `$${muM.toFixed(0)}`,
      `$${muH.toFixed(0)}`,
      fmtKRW(skU),
      fmtKRW(skB),
    ];
  });

  p.autoTable(p.doc, {
    startY: p.cursorY,
    head: [
      [
        "Scenario",
        "MU FY30 Rev",
        "MU EPS_FY28",
        "MU EPS_FY30",
        "MU Davidson",
        "MU Melius",
        "MU HSBC",
        "SK UBS",
        "SK Bernstein",
      ],
    ],
    body: rows,
    styles: { fontSize: 8, cellPadding: 1.5, halign: "right" },
    headStyles: { fillColor: [60, 60, 60], textColor: 255 },
    columnStyles: {
      0: { fontStyle: "bold", halign: "left", cellWidth: 38 },
      1: { cellWidth: 22 },
      2: { cellWidth: 22 },
      3: { cellWidth: 22 },
      4: { cellWidth: 22 },
      5: { cellWidth: 22 },
      6: { cellWidth: 22 },
      7: { cellWidth: 22 },
      8: { cellWidth: 26 },
    },
  });

  // Per-scenario thesis below the table.
  p.cursorY =
    (p.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  p.doc.setFont("helvetica", "bold");
  p.doc.setFontSize(10);
  p.doc.text("Thesis bullets", 14, p.cursorY);
  p.cursorY += 5;
  p.doc.setFont("helvetica", "normal");
  p.doc.setFontSize(8);
  for (const s of SCENARIOS) {
    const lines = p.doc.splitTextToSize(
      `${SCENARIO_DISPLAY[s]}: ${SCENARIO_THESIS[s]}`,
      180,
    );
    p.doc.text(lines, 14, p.cursorY);
    p.cursorY += 4 * lines.length + 1;
  }
}

function buildFooter(p: Page) {
  const total = p.doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    p.doc.setPage(i);
    p.doc.setFont("helvetica", "normal");
    p.doc.setFontSize(7);
    p.doc.setTextColor(120);
    p.doc.text(
      `memory-cycle-app  •  ${new Date().toISOString().slice(0, 10)}  •  page ${i} / ${total}`,
      14,
      p.doc.internal.pageSize.getHeight() - 8,
    );
    p.doc.setTextColor(0);
  }
}

export async function buildPdf(
  active: ScenarioId,
  overrides: UIOverrides,
  jsPDFCtor: typeof jsPDFType,
  applyAutoTable: ApplyAutoTableType,
): Promise<jsPDFType> {
  const doc = new jsPDFCtor({ orientation: "landscape", unit: "mm", format: "a4" });
  const p: Page = { doc, autoTable: applyAutoTable, cursorY: 18 };

  const out = runModel(buildInputs(active, overrides));
  buildPage1Summary(p, active, out);
  buildPage2Sensitivity(p, active, overrides);
  buildPage3PnL(p, active, out);
  buildPage4Scenarios(p, overrides);
  buildFooter(p);

  return doc;
}
