// Quick smoke check: print FY30 industry totals + per-maker shares.
// Pure-JS shim that mirrors lib/model/supply.ts — used to validate the
// workbook calibration without first having to compile TS. The vitest suite
// does the same checks against the real TS supplyModel.

import ExcelJS from "exceljs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
const PRODUCTS = ["DRAM_ex_HBM", "HBM3E", "HBM4", "HBM4E", "HBM5", "NAND"];
const EUV_TOOLS_PER_GW = 3.5;
const WAFERS_PER_GW_PER_YEAR = 233_600;

function familyOf(p) {
  if (p === "DRAM_ex_HBM" || p === "NAND") return p;
  return "HBM";
}

async function readWB() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path.join(__dirname, "..", "workbook.xlsx"));
  const euv = {};
  const mix = {};
  const gen = {};
  const bpw = { DRAM_ex_HBM: {}, HBM: {}, NAND: {} };
  const yld = {};
  for (const m of MAKERS) {
    euv[m] = {};
    mix[m] = {};
    gen[m] = {};
    yld[m] = {};
    for (const y of YEARS) {
      mix[m][y] = { DRAM_ex_HBM: 0, HBM: 0, NAND: 0 };
      gen[m][y] = { HBM3E: 0, HBM4: 0, HBM4E: 0, HBM5: 0 };
      yld[m][y] = { DRAM_ex_HBM: 0, HBM: 0, NAND: 0 };
    }
  }
  wb.getWorksheet("EUV_Inventory").eachRow((row, idx) => {
    if (idx === 1) return;
    const m = row.getCell(1).value;
    if (!MAKERS.includes(m)) return;
    YEARS.forEach((y, i) => (euv[m][y] = Number(row.getCell(2 + i).value ?? 0)));
  });
  wb.getWorksheet("Wafer_Capacity").eachRow((row, idx) => {
    if (idx === 1) return;
    const m = row.getCell(1).value;
    if (!MAKERS.includes(m)) return;
    const d = Number(row.getCell(2).value ?? 0);
    const h = Number(row.getCell(3).value ?? 0);
    const n = Number(row.getCell(4).value ?? 0);
    for (const y of YEARS) mix[m][y] = { DRAM_ex_HBM: d, HBM: h, NAND: n };
  });
  wb.getWorksheet("HBM_Gen_Mix").eachRow((row, idx) => {
    if (idx === 1) return;
    const m = row.getCell(1).value;
    const y = Number(row.getCell(2).value);
    if (!MAKERS.includes(m) || !YEARS.includes(y)) return;
    gen[m][y] = {
      HBM3E: Number(row.getCell(3).value ?? 0),
      HBM4: Number(row.getCell(4).value ?? 0),
      HBM4E: Number(row.getCell(5).value ?? 0),
      HBM5: Number(row.getCell(6).value ?? 0),
    };
  });
  wb.getWorksheet("Bits_Per_Wafer").eachRow((row, idx) => {
    if (idx === 1) return;
    const f = row.getCell(1).value;
    if (!FAMILIES.includes(f)) return;
    YEARS.forEach((y, i) => (bpw[f][y] = Number(row.getCell(2 + i).value ?? 0)));
  });
  wb.getWorksheet("Yields").eachRow((row, idx) => {
    if (idx === 1) return;
    const m = row.getCell(1).value;
    const f = row.getCell(2).value;
    if (!MAKERS.includes(m) || !FAMILIES.includes(f)) return;
    YEARS.forEach((y, i) => (yld[m][y][f] = Number(row.getCell(3 + i).value ?? 0)));
  });
  return { euv, mix, gen, bpw, yld };
}

function compute({ euv, mix, gen, bpw, yld }) {
  const out = {};
  const ind = {};
  for (const p of PRODUCTS) ind[p] = Object.fromEntries(YEARS.map((y) => [y, 0]));
  for (const m of MAKERS) {
    out[m] = {};
    for (const p of PRODUCTS) out[m][p] = {};
    for (const y of YEARS) {
      const wafers = (euv[m][y] / EUV_TOOLS_PER_GW) * WAFERS_PER_GW_PER_YEAR;
      for (const p of PRODUCTS) {
        const f = familyOf(p);
        const fs = mix[m][y][f];
        const gs = f === "HBM" ? gen[m][y][p] : 1;
        const w = wafers * fs * gs;
        const v = w * bpw[f][y] * yld[m][y][f];
        out[m][p][y] = v;
        ind[p][y] += v;
      }
    }
  }
  return { out, ind };
}

(async () => {
  const data = await readWB();
  const { out, ind } = compute(data);
  console.log("\n=== INDUSTRY TOTALS Gb (FY26 / FY27 / FY30 / FY35) ===");
  for (const p of PRODUCTS) {
    const v = (y) => (ind[p][y] / 1e9).toFixed(2) + "B";
    console.log(
      `  ${p.padEnd(14)}  ${v(2026).padStart(10)}  ${v(2027).padStart(10)}  ${v(2030).padStart(10)}  ${v(2035).padStart(10)}`,
    );
  }
  // HBM family rollup
  let hbmSum = (y) => HBM_GENS.reduce((s, g) => s + ind[g][y], 0);
  console.log(
    `  ${"HBM_total".padEnd(14)}  ${(hbmSum(2026) / 1e9).toFixed(2).padStart(9)}B  ${(hbmSum(2027) / 1e9).toFixed(2).padStart(9)}B  ${(hbmSum(2030) / 1e9).toFixed(2).padStart(9)}B  ${(hbmSum(2035) / 1e9).toFixed(2).padStart(9)}B`,
  );

  console.log("\n=== SANITY GATES (Davidson FY30 framework) ===");
  const dramFY30 = ind.DRAM_ex_HBM[2030] / 1e9; // billions of Gb
  const hbmFY30 = hbmSum(2030) / 1e9;
  const nandFY30 = ind.NAND[2030] / 1e9;
  const dGate = dramFY30 / 1066; // Davidson 1,066B Gb
  const hGate = hbmFY30 / 164;   // Davidson 164B Gb
  const nGate = nandFY30 / 1540; // Davidson 1,540B Gb
  console.log(`  DRAM ex-HBM FY30: ${dramFY30.toFixed(0)}B Gb (Davidson 1066B) — ratio ${dGate.toFixed(2)}`);
  console.log(`  HBM         FY30: ${hbmFY30.toFixed(0)}B Gb  (Davidson 164B) — ratio ${hGate.toFixed(2)}`);
  console.log(`  NAND        FY30: ${nandFY30.toFixed(0)}B Gb (Davidson 1540B) — ratio ${nGate.toFixed(2)}`);

  console.log("\n=== FY30 maker shares ===");
  const head = "Maker          " + PRODUCTS.map((p) => p.padStart(8)).join(" ");
  console.log(head);
  for (const m of MAKERS) {
    const cells = PRODUCTS.map((p) => {
      const tot = ind[p][2030] || 1;
      const sh = (out[m][p][2030] / tot) * 100;
      return sh.toFixed(1).padStart(7) + "%";
    });
    console.log(m.padEnd(15) + cells.join(" "));
  }

  console.log("\n=== UBS calibration: SK Hynix HBM bit share FY26/FY27 (target 51% / 44%) ===");
  for (const y of [2026, 2027]) {
    const tot = HBM_GENS.reduce((s, g) => s + ind[g][y], 0);
    const sk = HBM_GENS.reduce((s, g) => s + out.SK_Hynix[g][y], 0);
    console.log(`  FY${y}: ${(100 * sk / tot).toFixed(1)}%`);
  }

  console.log("\n=== UBS HBM industry bit demand anchor (FY26 18.4B Gb / FY27 24.7B Gb) ===");
  console.log(`  Industry HBM supply FY26: ${(hbmSum(2026) / 1e9).toFixed(1)}B Gb`);
  console.log(`  Industry HBM supply FY27: ${(hbmSum(2027) / 1e9).toFixed(1)}B Gb`);
})();
