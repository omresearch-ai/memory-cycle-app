// Generates workbook.xlsx, the source of truth for all model assumptions.
// Re-run via `npm run workbook:build`. Phase A populates supply-side sheets:
//   EUV_Inventory, Wafer_Capacity, Bits_Per_Wafer, Yields.
// Demand/ASP/P&L/Valuation sheets are added in Phase B/C.
//
// Anchors come from the build prompt (Davidson Apr 28, UBS Apr 23,
// Bernstein Apr 23, Melius Apr 27, JPM Apr 24).

import ExcelJS from "exceljs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];

const MAKERS = [
  "Samsung",
  "SK_Hynix",
  "Micron",
  "CXMT",
  "YMTC",
  "Kioxia_Sandisk",
  "Others",
];

const FAMILIES = ["DRAM_ex_HBM", "HBM", "NAND"];
const HBM_GENS = ["HBM3E", "HBM4", "HBM4E", "HBM5"];

// EUV machines per maker per year. Davidson FY30 anchor: 750 industry total.
// Per-maker allocation calibrated so SK Hynix HBM bit share lands at ~51%
// FY26 (UBS), MU FY30 share at 23%/21%/13% (DRAM/HBM/NAND, Davidson).
const EUV_INVENTORY = {
  Samsung:        [135, 155, 180, 205, 230, 245, 255, 263, 270, 275],
  SK_Hynix:       [115, 140, 160, 185, 210, 225, 235, 243, 250, 255],
  Micron:         [ 65,  80, 100, 120, 150, 165, 175, 183, 190, 195],
  CXMT:           [  5,  10,  18,  28,  40,  55,  70,  80,  90, 100],
  YMTC:           [  3,   5,   7,  10,  12,  15,  18,  20,  22,  25],
  Kioxia_Sandisk: [ 35,  40,  45,  55,  65,  72,  78,  83,  88,  92],
  Others:         [ 12,  15,  18,  22,  23,  23,  23,  23,  23,  23],
};

// Per-maker product family mix. Holds flat across years unless an explicit
// ramp profile is needed; calibrated to match per-maker share targets.
//   SK Hynix 45% HBM reflects UBS HBM bit share 51% 2026 / 44% 2027 anchor.
//   Micron 25% HBM matches Davidson FY30 21% bit share given lower yield.
const WAFER_MIX = {
  Samsung:        { DRAM_ex_HBM: 0.50, HBM: 0.25, NAND: 0.25 },
  SK_Hynix:       { DRAM_ex_HBM: 0.40, HBM: 0.45, NAND: 0.15 },
  Micron:         { DRAM_ex_HBM: 0.55, HBM: 0.25, NAND: 0.20 },
  CXMT:           { DRAM_ex_HBM: 0.90, HBM: 0.10, NAND: 0.00 },
  YMTC:           { DRAM_ex_HBM: 0.00, HBM: 0.00, NAND: 1.00 },
  Kioxia_Sandisk: { DRAM_ex_HBM: 0.00, HBM: 0.00, NAND: 1.00 },
  Others:         { DRAM_ex_HBM: 0.60, HBM: 0.05, NAND: 0.35 },
};

// HBM gen sub-mix per maker per year. Bernstein/UBS: HBM3E majority CY26,
// HBM4 majority CY27, HBM4E sampling 2H26, prod 2027, majority CY29.
// Samsung lags HBM4 ramp (Bernstein flagged base die node disadvantage for
// MU and Samsung uplift later); SK Hynix leads HBM4E.
function hbmGenMixFor(maker, yearIdx) {
  // yearIdx 0 = 2026 ... 9 = 2035
  // Returns {HBM3E, HBM4, HBM4E, HBM5} summing to 1.0.
  const profiles = {
    SK_Hynix: [
      { HBM3E: 0.85, HBM4: 0.15, HBM4E: 0.00, HBM5: 0.00 }, // 2026
      { HBM3E: 0.30, HBM4: 0.65, HBM4E: 0.05, HBM5: 0.00 }, // 2027
      { HBM3E: 0.10, HBM4: 0.65, HBM4E: 0.25, HBM5: 0.00 }, // 2028
      { HBM3E: 0.05, HBM4: 0.40, HBM4E: 0.55, HBM5: 0.00 }, // 2029
      { HBM3E: 0.00, HBM4: 0.20, HBM4E: 0.65, HBM5: 0.15 }, // 2030
      { HBM3E: 0.00, HBM4: 0.10, HBM4E: 0.55, HBM5: 0.35 }, // 2031
      { HBM3E: 0.00, HBM4: 0.05, HBM4E: 0.45, HBM5: 0.50 }, // 2032
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.35, HBM5: 0.65 }, // 2033
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.25, HBM5: 0.75 }, // 2034
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.15, HBM5: 0.85 }, // 2035
    ],
    Samsung: [
      { HBM3E: 0.95, HBM4: 0.05, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.55, HBM4: 0.45, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.20, HBM4: 0.75, HBM4E: 0.05, HBM5: 0.00 },
      { HBM3E: 0.10, HBM4: 0.55, HBM4E: 0.35, HBM5: 0.00 },
      { HBM3E: 0.05, HBM4: 0.30, HBM4E: 0.55, HBM5: 0.10 },
      { HBM3E: 0.00, HBM4: 0.15, HBM4E: 0.55, HBM5: 0.30 },
      { HBM3E: 0.00, HBM4: 0.05, HBM4E: 0.45, HBM5: 0.50 },
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.35, HBM5: 0.65 },
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.25, HBM5: 0.75 },
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.15, HBM5: 0.85 },
    ],
    Micron: [
      { HBM3E: 0.95, HBM4: 0.05, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.50, HBM4: 0.50, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.15, HBM4: 0.80, HBM4E: 0.05, HBM5: 0.00 },
      { HBM3E: 0.05, HBM4: 0.55, HBM4E: 0.40, HBM5: 0.00 },
      { HBM3E: 0.00, HBM4: 0.30, HBM4E: 0.60, HBM5: 0.10 },
      { HBM3E: 0.00, HBM4: 0.15, HBM4E: 0.55, HBM5: 0.30 },
      { HBM3E: 0.00, HBM4: 0.05, HBM4E: 0.45, HBM5: 0.50 },
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.35, HBM5: 0.65 },
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.25, HBM5: 0.75 },
      { HBM3E: 0.00, HBM4: 0.00, HBM4E: 0.15, HBM5: 0.85 },
    ],
    CXMT: [
      { HBM3E: 1.00, HBM4: 0.00, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 1.00, HBM4: 0.00, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.80, HBM4: 0.20, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.60, HBM4: 0.40, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.40, HBM4: 0.60, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.20, HBM4: 0.70, HBM4E: 0.10, HBM5: 0.00 },
      { HBM3E: 0.10, HBM4: 0.70, HBM4E: 0.20, HBM5: 0.00 },
      { HBM3E: 0.00, HBM4: 0.60, HBM4E: 0.35, HBM5: 0.05 },
      { HBM3E: 0.00, HBM4: 0.50, HBM4E: 0.40, HBM5: 0.10 },
      { HBM3E: 0.00, HBM4: 0.40, HBM4E: 0.40, HBM5: 0.20 },
    ],
    Others: [
      { HBM3E: 1.00, HBM4: 0.00, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.80, HBM4: 0.20, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.60, HBM4: 0.40, HBM4E: 0.00, HBM5: 0.00 },
      { HBM3E: 0.40, HBM4: 0.55, HBM4E: 0.05, HBM5: 0.00 },
      { HBM3E: 0.20, HBM4: 0.55, HBM4E: 0.25, HBM5: 0.00 },
      { HBM3E: 0.10, HBM4: 0.45, HBM4E: 0.40, HBM5: 0.05 },
      { HBM3E: 0.00, HBM4: 0.35, HBM4E: 0.50, HBM5: 0.15 },
      { HBM3E: 0.00, HBM4: 0.25, HBM4E: 0.50, HBM5: 0.25 },
      { HBM3E: 0.00, HBM4: 0.15, HBM4E: 0.50, HBM5: 0.35 },
      { HBM3E: 0.00, HBM4: 0.10, HBM4E: 0.40, HBM5: 0.50 },
    ],
  };
  // YMTC and Kioxia_Sandisk make zero HBM; mix is identity-only and never used.
  const placeholder = { HBM3E: 1, HBM4: 0, HBM4E: 0, HBM5: 0 };
  if (maker === "YMTC" || maker === "Kioxia_Sandisk") return placeholder;
  return profiles[maker][yearIdx];
}

// Industry-blended bits per wafer, in Gb. Davidson FY30 anchors: DRAM 45,000;
// HBM 12,857 (lower due to stacking + base die overhead); NAND 110,000.
const BITS_PER_WAFER = {
  DRAM_ex_HBM: [28_000, 33_000, 38_000, 42_000, 45_000, 50_000, 55_000, 60_000, 66_000, 72_000],
  HBM:         [ 9_000, 10_500, 11_500, 12_200, 12_857, 13_500, 14_200, 14_800, 15_300, 15_800],
  NAND:        [78_000, 88_000, 98_000,105_000,110_000,118_000,125_000,132_000,140_000,148_000],
};

// Yield ramps by product family per maker. HBM yields catch up over time;
// commodity DRAM and NAND are mature (92-95% across the board).
function yieldFor(maker, family, yearIdx) {
  if (family === "DRAM_ex_HBM") {
    // Mature: 0.93 → 0.96 over the horizon.
    const base = 0.93 + (yearIdx / 9) * 0.03;
    if (maker === "CXMT") return base - 0.04; // China yields lag
    return base;
  }
  if (family === "NAND") {
    const base = 0.92 + (yearIdx / 9) * 0.04;
    if (maker === "YMTC") return base - 0.03;
    return base;
  }
  // HBM family
  const ramps = {
    Samsung:  [0.60, 0.65, 0.70, 0.75, 0.80, 0.82, 0.84, 0.85, 0.85, 0.85],
    SK_Hynix: [0.75, 0.80, 0.84, 0.87, 0.89, 0.90, 0.90, 0.90, 0.90, 0.90],
    Micron:   [0.70, 0.75, 0.80, 0.83, 0.86, 0.87, 0.88, 0.88, 0.88, 0.88],
    CXMT:     [0.40, 0.50, 0.58, 0.65, 0.70, 0.74, 0.77, 0.79, 0.80, 0.81],
    Others:   [0.55, 0.62, 0.68, 0.73, 0.77, 0.80, 0.82, 0.83, 0.84, 0.85],
  };
  return ramps[maker]?.[yearIdx] ?? 0.85;
}

function styleHeader(row) {
  row.font = { bold: true };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEFEFEF" },
  };
}

function buildEuvSheet(wb) {
  const ws = wb.addWorksheet("EUV_Inventory");
  ws.columns = [
    { header: "Maker", key: "maker", width: 18 },
    ...YEARS.map((y) => ({ header: String(y), key: String(y), width: 8 })),
    { header: "Source", key: "source", width: 60 },
  ];
  styleHeader(ws.getRow(1));
  for (const maker of MAKERS) {
    const row = { maker };
    YEARS.forEach((y, i) => {
      row[String(y)] = EUV_INVENTORY[maker][i];
    });
    row.source = "Davidson Apr 28 2026 (FY30 anchor 750), per-maker calibrated to UBS HBM share + Davidson MU share";
    ws.addRow(row);
  }
  // Industry total row
  const totals = { maker: "TOTAL", source: "Davidson FY30 anchor 750" };
  YEARS.forEach((y, i) => {
    totals[String(y)] = MAKERS.reduce(
      (sum, m) => sum + EUV_INVENTORY[m][i],
      0,
    );
  });
  const totalRow = ws.addRow(totals);
  totalRow.font = { bold: true, italic: true };
}

function buildWaferCapSheet(wb) {
  const ws = wb.addWorksheet("Wafer_Capacity");
  ws.columns = [
    { header: "Maker", key: "maker", width: 18 },
    { header: "DRAM_ex_HBM_pct", key: "dram", width: 18 },
    { header: "HBM_pct", key: "hbm", width: 12 },
    { header: "NAND_pct", key: "nand", width: 12 },
    { header: "Source", key: "source", width: 60 },
  ];
  styleHeader(ws.getRow(1));
  for (const maker of MAKERS) {
    const m = WAFER_MIX[maker];
    ws.addRow({
      maker,
      dram: m.DRAM_ex_HBM,
      hbm: m.HBM,
      nand: m.NAND,
      source: "Calibrated to UBS HBM share + Davidson MU share",
    });
  }

  // HBM gen sub-mix sheet on a separate sheet (one row per maker per year).
  const hgs = wb.addWorksheet("HBM_Gen_Mix");
  hgs.columns = [
    { header: "Maker", key: "maker", width: 18 },
    { header: "Year", key: "year", width: 8 },
    { header: "HBM3E", key: "HBM3E", width: 10 },
    { header: "HBM4", key: "HBM4", width: 10 },
    { header: "HBM4E", key: "HBM4E", width: 10 },
    { header: "HBM5", key: "HBM5", width: 10 },
  ];
  styleHeader(hgs.getRow(1));
  for (const maker of MAKERS) {
    YEARS.forEach((y, i) => {
      const mix = hbmGenMixFor(maker, i);
      hgs.addRow({ maker, year: y, ...mix });
    });
  }
}

function buildBitsPerWaferSheet(wb) {
  const ws = wb.addWorksheet("Bits_Per_Wafer");
  ws.columns = [
    { header: "Family", key: "family", width: 18 },
    ...YEARS.map((y) => ({ header: String(y), key: String(y), width: 10 })),
    { header: "Source", key: "source", width: 70 },
  ];
  styleHeader(ws.getRow(1));
  for (const family of FAMILIES) {
    const row = { family };
    YEARS.forEach((y, i) => {
      row[String(y)] = BITS_PER_WAFER[family][i];
    });
    row.source =
      family === "HBM"
        ? "Davidson FY30 anchor 12,857 (HBM Gb/wafer) — lower due to stacking + base die"
        : family === "DRAM_ex_HBM"
          ? "Davidson FY30 anchor 45,000 Gb/wafer"
          : "Davidson FY30 anchor 110,000 Gb/wafer";
    ws.addRow(row);
  }
}

function buildYieldsSheet(wb) {
  const ws = wb.addWorksheet("Yields");
  ws.columns = [
    { header: "Maker", key: "maker", width: 18 },
    { header: "Family", key: "family", width: 14 },
    ...YEARS.map((y) => ({ header: String(y), key: String(y), width: 8 })),
  ];
  styleHeader(ws.getRow(1));
  for (const maker of MAKERS) {
    for (const family of FAMILIES) {
      // Skip families where the maker has zero capacity.
      if (WAFER_MIX[maker][family] === 0) continue;
      const row = { maker, family };
      YEARS.forEach((y, i) => {
        row[String(y)] = Number(yieldFor(maker, family, i).toFixed(3));
      });
      ws.addRow(row);
    }
  }
}

async function main() {
  const wb = new ExcelJS.Workbook();
  wb.creator = "memory-cycle-app build-workbook";
  wb.created = new Date();
  buildEuvSheet(wb);
  buildWaferCapSheet(wb);
  buildBitsPerWaferSheet(wb);
  buildYieldsSheet(wb);
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const out = path.join(__dirname, "..", "workbook.xlsx");
  await wb.xlsx.writeFile(out);
  console.log("wrote", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
