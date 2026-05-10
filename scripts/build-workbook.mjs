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
const HBM_GENS = ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"];
const END_MARKETS = ["AI_server", "Traditional_server", "Mobile", "PC", "Auto_IoT"];
const NAND_TIERS = ["Enterprise_G3", "Inference_G3_5", "Client", "Embedded_industrial"];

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

// Per-maker product family mix, by year. Migrates SK Hynix HBM share from
// 45% FY26 → 37% FY35 as Samsung HBM4 ramp succeeds (Bernstein Korea export
// tracker Apr 21 2026; UBS 51% → 44% FY26→FY27 HBM bit share). Samsung HBM
// front-loads (32→36→34→...→33) reflecting HBM4 yield catch-up late-2026
// (Bernstein Apr 23 2026). Micron 20%→29% (capped by base die node
// disadvantage). CXMT/YMTC/Kioxia held flat.
//
// Phase A.2 calibration (Option 2): tweaked Samsung & SK HBM wafer-mix
// from the original prompt trajectory to land UBS bit-share gates within
// ±5pp. Deltas absorbed by DRAM_ex_HBM (NAND mix per spec). See
// OPEN_QUESTIONS.md A-2 for the math derivation.
//
// One array per maker per family with 10 entries (FY26..FY35). Three arrays
// per maker must sum to 1.0 for every year index.
const WAFER_MIX = {
  Samsung: {
    DRAM_ex_HBM: [0.48, 0.40, 0.41, 0.40, 0.40, 0.39, 0.38, 0.37, 0.36, 0.36],
    HBM:         [0.32, 0.36, 0.34, 0.33, 0.32, 0.32, 0.32, 0.33, 0.33, 0.33],
    NAND:        [0.20, 0.24, 0.25, 0.27, 0.28, 0.29, 0.30, 0.30, 0.31, 0.31],
  },
  SK_Hynix: {
    DRAM_ex_HBM: [0.40, 0.45, 0.47, 0.48, 0.48, 0.48, 0.48, 0.48, 0.48, 0.48],
    HBM:         [0.45, 0.40, 0.38, 0.37, 0.37, 0.37, 0.37, 0.37, 0.37, 0.37],
    NAND:        [0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15],
  },
  Micron: {
    DRAM_ex_HBM: [0.60, 0.58, 0.56, 0.55, 0.54, 0.53, 0.52, 0.52, 0.51, 0.51],
    HBM:         [0.20, 0.23, 0.25, 0.26, 0.26, 0.27, 0.28, 0.28, 0.29, 0.29],
    NAND:        [0.20, 0.19, 0.19, 0.19, 0.20, 0.20, 0.20, 0.20, 0.20, 0.20],
  },
  CXMT: {
    DRAM_ex_HBM: [0.92, 0.91, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90, 0.90],
    HBM:         [0.08, 0.09, 0.10, 0.10, 0.10, 0.10, 0.10, 0.10, 0.10, 0.10],
    NAND:        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00],
  },
  YMTC: {
    DRAM_ex_HBM: Array(10).fill(0),
    HBM:         Array(10).fill(0),
    NAND:        Array(10).fill(1.0),
  },
  Kioxia_Sandisk: {
    DRAM_ex_HBM: Array(10).fill(0),
    HBM:         Array(10).fill(0),
    NAND:        Array(10).fill(1.0),
  },
  Others: {
    DRAM_ex_HBM: Array(10).fill(0.60),
    HBM:         Array(10).fill(0.05),
    NAND:        Array(10).fill(0.35),
  },
};

// Validate sums = 1.0 for every (maker, year) at build time so a typo can't
// silently propagate to defaults.ts.
for (const maker of MAKERS) {
  const m = WAFER_MIX[maker];
  for (let i = 0; i < 10; i++) {
    const s = m.DRAM_ex_HBM[i] + m.HBM[i] + m.NAND[i];
    if (Math.abs(s - 1.0) > 1e-9) {
      throw new Error(
        `WAFER_MIX[${maker}] year index ${i} sums to ${s}, expected 1.0`,
      );
    }
  }
}

// HBM gen sub-mix per maker per year. Bernstein/UBS: HBM3E majority CY26,
// HBM4 majority CY27, HBM4E sampling 2H26, prod 2027, majority CY29.
// Samsung lags HBM4 ramp (Bernstein flagged base die node disadvantage for
// MU and Samsung uplift later); SK Hynix leads HBM4E.
//
// HBM3 supply is zero from FY26 onward — industry has shifted to HBM3E.
// Hopper's HBM3 demand is satisfied either by drawing down inventory or by
// HBM3E substitution at the package level (covered in the demand model).
function hbmGenMixFor(maker, yearIdx) {
  // yearIdx 0 = 2026 ... 9 = 2035
  // Returns {HBM3, HBM3E, HBM4, HBM4E, HBM5} summing to 1.0.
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
  const placeholder = { HBM3: 0, HBM3E: 1, HBM4: 0, HBM4E: 0, HBM5: 0 };
  if (maker === "YMTC" || maker === "Kioxia_Sandisk") return placeholder;
  // Augment each profile with HBM3=0 so all HBM gens are represented.
  const p = profiles[maker][yearIdx];
  return { HBM3: 0, ...p };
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
  // Layout: Maker | Family | 2026 | 2027 | ... | 2035 | Source
  // One row per (maker, family). Three rows per maker. SK Hynix HBM declines
  // 50→37%, Samsung HBM climbs 25→34%, mirroring UBS/Bernstein share thesis.
  const ws = wb.addWorksheet("Wafer_Capacity");
  ws.columns = [
    { header: "Maker", key: "maker", width: 18 },
    { header: "Family", key: "family", width: 14 },
    ...YEARS.map((y) => ({ header: String(y), key: String(y), width: 8 })),
    { header: "Source", key: "source", width: 60 },
  ];
  styleHeader(ws.getRow(1));
  for (const maker of MAKERS) {
    for (const family of FAMILIES) {
      const arr = WAFER_MIX[maker][family];
      const row = { maker, family };
      YEARS.forEach((y, i) => {
        row[String(y)] = arr[i];
      });
      row.source =
        maker === "SK_Hynix" && family === "HBM"
          ? "UBS Apr 23 2026: HBM bit share 51% FY26 → 44% FY27 (declining)"
          : maker === "Samsung" && family === "HBM"
            ? "Bernstein Korea export tracker Apr 21 2026: Samsung HBM4 share gain late-2026"
            : maker === "Micron" && family === "HBM"
              ? "Bernstein Apr 23 2026: MU base die node disadvantage caps HBM share"
              : "Calibrated to UBS HBM share + Davidson MU share";
      ws.addRow(row);
    }
  }

  // HBM gen sub-mix sheet on a separate sheet (one row per maker per year).
  // HBM3 column is included for completeness and is zero everywhere — all
  // makers have shifted to HBM3E by FY26.
  const hgs = wb.addWorksheet("HBM_Gen_Mix");
  hgs.columns = [
    { header: "Maker", key: "maker", width: 18 },
    { header: "Year", key: "year", width: 8 },
    { header: "HBM3", key: "HBM3", width: 10 },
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

// ============================================================================
// Phase B — Demand sheets
// ============================================================================
//
// HBM_Demand: one row per accelerator chip / SKU. units in millions.
//   Sources cited inline. Trainium 3, MAIA, and Other_ASICs split into
//   HBM3E/HBM4 variants because the program transitions gen mid-horizon.
//   Hopper is HBM3 (not HBM3E); supply-side substitutes via HBM3E.

const HBM_DEMAND_ROWS = [
  // chip, program, vendor, gen, stacks, capacity_GB, units[10y FY26..FY35], source
  {
    chip: "Hopper_H100_H200", program: "Hopper", vendor: "NVIDIA",
    gen: "HBM3", stacks: 6, capacity_GB: 110,
    units: [5.8, 3.5, 1.8, 0.9, 0.5, 0.2, 0.1, 0.05, 0, 0],
    source: "User anchor 5.8→0.5 FY26→FY30; rolling off post-Blackwell",
  },
  {
    chip: "Blackwell_B200_GB200", program: "Blackwell", vendor: "NVIDIA",
    gen: "HBM3E", stacks: 8, capacity_GB: 192,
    units: [5.8, 5.0, 4.0, 3.2, 2.5, 1.5, 0.8, 0.3, 0.1, 0],
    source: "Bernstein NVDA Pulse 1Q26: 5.8→2.5 FY26→FY30",
  },
  {
    chip: "Rubin", program: "Rubin", vendor: "NVIDIA",
    gen: "HBM4", stacks: 8, capacity_GB: 288,
    units: [1.3, 2.2, 4.5, 6.5, 8.5, 8.0, 6.0, 3.5, 1.5, 0.5],
    source: "User anchor 1.3→8.5 FY26→FY30; JPM trim 2.8→2.2M FY27 base",
  },
  {
    chip: "Rubin_Ultra", program: "Rubin_Ultra", vendor: "NVIDIA",
    gen: "HBM4", stacks: 12, capacity_GB: 432,
    units: [0, 0, 0.8, 2.5, 4.5, 6.0, 6.5, 6.0, 5.0, 4.0],
    source: "User anchor 0→4.5 FY28+; ramps post-Rubin baseline",
  },
  {
    chip: "Feynman", program: "Feynman", vendor: "NVIDIA",
    gen: "HBM4E", stacks: 16, capacity_GB: 576,
    units: [0, 0, 0, 0.5, 2.0, 4.5, 7.0, 8.5, 8.0, 7.0],
    source: "User anchor 0→2.0 FY29+; HBM4E adoption per UBS",
  },
  {
    chip: "MI300_325", program: "MI300_325", vendor: "AMD",
    gen: "HBM3E", stacks: 8, capacity_GB: 192,
    units: [1.0, 0.7, 0.5, 0.4, 0.3, 0.15, 0.05, 0, 0, 0],
    source: "User anchor 1.0→0.3 FY26→FY30; rolling off",
  },
  {
    chip: "MI355_450", program: "MI355_450", vendor: "AMD",
    gen: "HBM4", stacks: 12, capacity_GB: 432,
    units: [0.1, 0.8, 1.5, 2.0, 2.5, 3.0, 3.0, 2.5, 2.0, 1.5],
    source: "User anchor 0.1→2.5 FY26→FY30; MI450 ramp 2H26",
  },
  {
    chip: "TPU_v7_Ironwood", program: "TPU_v7", vendor: "Google",
    gen: "HBM3E", stacks: 6, capacity_GB: 192,
    units: [4.3, 5.5, 6.0, 6.0, 6.0, 4.0, 2.0, 1.0, 0.3, 0],
    source: "JPM Apr 9 CoWoS reallocation: 4.3→6.0 FY26→FY30",
  },
  {
    chip: "TPU_v8_Sunfish", program: "TPU_v8", vendor: "Google",
    gen: "HBM4", stacks: 8, capacity_GB: 256,
    units: [0, 0, 0.5, 3.0, 8.0, 10.0, 11.0, 11.0, 9.0, 6.0],
    source: "User anchor 0→8.0 FY28+; Google internal ramp",
  },
  {
    chip: "Trainium_3_HBM3E", program: "Trainium_3", vendor: "AWS",
    gen: "HBM3E", stacks: 8, capacity_GB: 192,
    units: [1.2, 1.5, 1.0, 0.5, 0.2, 0, 0, 0, 0, 0],
    source: "User anchor split: HBM3E early phase of Trainium 3",
  },
  {
    chip: "Trainium_3_HBM4", program: "Trainium_3", vendor: "AWS",
    gen: "HBM4", stacks: 8, capacity_GB: 256,
    units: [0, 0.5, 1.5, 3.0, 4.3, 5.0, 5.0, 4.5, 4.0, 3.0],
    source: "User anchor split: HBM4 mature phase of Trainium 3",
  },
  {
    chip: "MAIA_HBM3E", program: "MAIA", vendor: "Microsoft",
    gen: "HBM3E", stacks: 8, capacity_GB: 192,
    units: [0.6, 0.7, 0.5, 0.3, 0.1, 0, 0, 0, 0, 0],
    source: "User anchor split: HBM3E early phase of MAIA 200",
  },
  {
    chip: "MAIA_HBM4", program: "MAIA", vendor: "Microsoft",
    gen: "HBM4", stacks: 8, capacity_GB: 256,
    units: [0, 0.3, 1.0, 1.7, 2.4, 2.8, 3.0, 3.0, 2.7, 2.3],
    source: "User anchor split: HBM4 mature phase of MAIA 300",
  },
  {
    chip: "Other_ASICs_HBM3E", program: "Other_ASICs", vendor: "Various",
    gen: "HBM3E", stacks: 6, capacity_GB: 144,
    units: [1.7, 2.0, 2.0, 1.5, 1.0, 0.3, 0, 0, 0, 0],
    source: "MTIA, OpenAI Titan, Cisco Silicon One — HBM3E early phase",
  },
  {
    chip: "Other_ASICs_HBM4", program: "Other_ASICs", vendor: "Various",
    gen: "HBM4", stacks: 8, capacity_GB: 192,
    units: [0, 0.5, 1.0, 2.5, 4.0, 5.0, 5.0, 4.5, 4.0, 3.0],
    source: "Other ASICs migrating to HBM4 by CY28",
  },
];

function buildHBMDemandSheet(wb) {
  const ws = wb.addWorksheet("HBM_Demand");
  ws.columns = [
    { header: "chip", key: "chip", width: 22 },
    { header: "program", key: "program", width: 14 },
    { header: "vendor", key: "vendor", width: 12 },
    { header: "gen", key: "gen", width: 8 },
    { header: "stacks", key: "stacks", width: 8 },
    { header: "capacity_GB", key: "capacity_GB", width: 12 },
    ...YEARS.map((y) => ({ header: String(y), key: String(y), width: 8 })),
    { header: "source", key: "source", width: 70 },
  ];
  styleHeader(ws.getRow(1));
  for (const row of HBM_DEMAND_ROWS) {
    const r = {
      chip: row.chip,
      program: row.program,
      vendor: row.vendor,
      gen: row.gen,
      stacks: row.stacks,
      capacity_GB: row.capacity_GB,
      source: row.source,
    };
    YEARS.forEach((y, i) => (r[String(y)] = row.units[i]));
    ws.addRow(r);
  }
}

// DRAM_Demand by end-market (Gb per year). Anchors per build prompt:
//   AI_server FY26 35bn → FY30 250bn (~7x; AI infra build-out)
//   Traditional_server ~5% YoY (FY26 280bn → FY30 340bn)
//   Mobile ~10% YoY content (12GB+ flagship per Davidson; FY26 220bn → FY30 320bn)
//   PC ~12% YoY content (16GB AI PC baseline 2x prior 8GB; FY26 110bn → FY30 175bn)
//   Auto/IoT ~15% YoY (FY26 25bn → FY30 45bn)

const DRAM_DEMAND_BY_MARKET = {
  // 10-year arrays in B Gb. Smoothed exponential between anchors.
  AI_server:           [35,  70, 130, 195, 250, 305, 360, 410, 455, 500],
  Traditional_server:  [280, 294, 308, 324, 340, 357, 375, 394, 414, 434],
  Mobile:              [220, 240, 262, 290, 320, 352, 387, 425, 468, 515],
  PC:                  [110, 124, 138, 156, 175, 196, 220, 246, 275, 308],
  Auto_IoT:            [25,  29,  33,  39,  45,  52,  60,  69,  79,  91],
};

function buildDRAMDemandSheet(wb) {
  const ws = wb.addWorksheet("DRAM_Demand");
  ws.columns = [
    { header: "end_market", key: "market", width: 22 },
    ...YEARS.map((y) => ({ header: String(y), key: String(y), width: 10 })),
    { header: "unit", key: "unit", width: 8 },
    { header: "source", key: "source", width: 60 },
  ];
  styleHeader(ws.getRow(1));
  const sources = {
    AI_server: "User anchor 35bn→250bn FY26→FY30 (~7x AI infra build-out)",
    Traditional_server: "~5% YoY content growth",
    Mobile: "Davidson: 12GB+ flagship; ~10% YoY content",
    PC: "Davidson: 16GB AI PC baseline 2x prior 8GB; ~12% YoY",
    Auto_IoT: "~15% YoY automotive + edge expansion",
  };
  for (const market of END_MARKETS) {
    const arr = DRAM_DEMAND_BY_MARKET[market];
    const row = { market, unit: "B Gb", source: sources[market] };
    YEARS.forEach((y, i) => (row[String(y)] = arr[i]));
    ws.addRow(row);
  }
}

// NAND_Demand by tier. Inference G3.5 is the post-Davidson Melius tier;
// Sandisk 75-100 EB CY27 anchor implies ~600-800B Gb FY27, doubling FY28.
// Davidson framework misses G3.5 entirely — see OPEN_QUESTIONS A-3.

const NAND_DEMAND_BY_TIER = {
  // 10-year arrays in B Gb
  Enterprise_G3:      [480, 555, 635, 730, 850, 970, 1095, 1220, 1340, 1455],
  Inference_G3_5:     [50,  600, 1300, 2100, 3000, 3900, 4700, 5400, 6000, 6500],
  Client:             [380, 405, 425, 450, 480, 505, 530, 555, 575, 595],
  Embedded_industrial:[90,  98,  106, 117, 130, 142, 155, 170, 185, 200],
};

function buildNANDDemandSheet(wb) {
  const ws = wb.addWorksheet("NAND_Demand");
  ws.columns = [
    { header: "tier", key: "tier", width: 22 },
    ...YEARS.map((y) => ({ header: String(y), key: String(y), width: 10 })),
    { header: "unit", key: "unit", width: 8 },
    { header: "source", key: "source", width: 70 },
  ];
  styleHeader(ws.getRow(1));
  const sources = {
    Enterprise_G3: "User anchor 480bn→850bn FY26→FY30 (datacenter SSD)",
    Inference_G3_5:
      "Melius G3.5 ICMS BlueField-4: 75-100 EB CY27 (Sandisk), 2x CY28",
    Client: "User anchor 380bn→480bn (modest growth)",
    Embedded_industrial: "User anchor 90bn→130bn",
  };
  for (const tier of NAND_TIERS) {
    const arr = NAND_DEMAND_BY_TIER[tier];
    const row = { tier, unit: "B Gb", source: sources[tier] };
    YEARS.forEach((y, i) => (row[String(y)] = arr[i]));
    ws.addRow(row);
  }
}

// Bit_Trade_Ratio: wafer-area multipliers per HBM gen (Melius). Used in
// Phase C to convert demand bits to "effective wafer-area demand" against
// HBM family supply, so HBM4E (4.3x) consumes more wafer area than HBM3E
// (3.0x) for the same Gb.

const BIT_TRADE_RATIO = {
  HBM3:  2.5,
  HBM3E: 3.0,
  HBM4:  3.5,
  HBM4E: 4.3,
  HBM5:  5.0,
};

function buildBitTradeRatioSheet(wb) {
  const ws = wb.addWorksheet("Bit_Trade_Ratio");
  ws.columns = [
    { header: "gen", key: "gen", width: 10 },
    { header: "multiplier", key: "multiplier", width: 14 },
    { header: "source", key: "source", width: 50 },
  ];
  styleHeader(ws.getRow(1));
  for (const gen of HBM_GENS) {
    ws.addRow({
      gen,
      multiplier: BIT_TRADE_RATIO[gen],
      source: "Melius Apr 27 2026 wafer-area trade ratio",
    });
  }
}

async function main() {
  const wb = new ExcelJS.Workbook();
  wb.creator = "memory-cycle-app build-workbook";
  wb.created = new Date();
  // Phase A — supply
  buildEuvSheet(wb);
  buildWaferCapSheet(wb);
  buildBitsPerWaferSheet(wb);
  buildYieldsSheet(wb);
  // Phase B — demand
  buildHBMDemandSheet(wb);
  buildDRAMDemandSheet(wb);
  buildNANDDemandSheet(wb);
  buildBitTradeRatioSheet(wb);
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const out = path.join(__dirname, "..", "workbook.xlsx");
  await wb.xlsx.writeFile(out);
  console.log("wrote", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
