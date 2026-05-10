// Quick demand-side smoke check. Mirrors lib/model/demand.ts in pure JS so
// we can validate workbook calibration without compiling TS.

import ExcelJS from "exceljs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];
const HBM_GENS = ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"];
const END_MARKETS = ["AI_server", "Traditional_server", "Mobile", "PC", "Auto_IoT"];
const NAND_TIERS = ["Enterprise_G3", "Inference_G3_5", "Client", "Embedded_industrial"];

async function main() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path.join(__dirname, "..", "workbook.xlsx"));

  // HBM_Demand
  const hbmByGen = {};
  for (const g of HBM_GENS) {
    hbmByGen[g] = Object.fromEntries(YEARS.map((y) => [y, 0]));
  }
  const chips = [];
  wb.getWorksheet("HBM_Demand").eachRow((row, idx) => {
    if (idx === 1) return;
    const chip = row.getCell(1).value;
    const gen = row.getCell(4).value;
    const cap = Number(row.getCell(6).value ?? 0);
    if (!chip || !HBM_GENS.includes(gen)) return;
    const units = {};
    YEARS.forEach((y, i) => (units[y] = Number(row.getCell(7 + i).value ?? 0)));
    chips.push({ chip, gen, cap, units });
    for (const y of YEARS) {
      hbmByGen[gen][y] += units[y] * 1e6 * cap * 8;
    }
  });

  // DRAM_Demand
  const dramTotal = Object.fromEntries(YEARS.map((y) => [y, 0]));
  const dramByMarket = {};
  for (const m of END_MARKETS) dramByMarket[m] = {};
  wb.getWorksheet("DRAM_Demand").eachRow((row, idx) => {
    if (idx === 1) return;
    const m = row.getCell(1).value;
    if (!END_MARKETS.includes(m)) return;
    YEARS.forEach((y, i) => {
      const v = Number(row.getCell(2 + i).value ?? 0) * 1e9;
      dramByMarket[m][y] = v;
      dramTotal[y] += v;
    });
  });

  // NAND_Demand
  const nandTotal = Object.fromEntries(YEARS.map((y) => [y, 0]));
  const nandByTier = {};
  for (const t of NAND_TIERS) nandByTier[t] = {};
  wb.getWorksheet("NAND_Demand").eachRow((row, idx) => {
    if (idx === 1) return;
    const t = row.getCell(1).value;
    if (!NAND_TIERS.includes(t)) return;
    YEARS.forEach((y, i) => {
      const v = Number(row.getCell(2 + i).value ?? 0) * 1e9;
      nandByTier[t][y] = v;
      nandTotal[y] += v;
    });
  });

  const hbmFamily = (y) => HBM_GENS.reduce((s, g) => s + hbmByGen[g][y], 0);

  console.log("\n=== HBM demand by gen (B Gb) ===");
  console.log("              FY26    FY27    FY28    FY29    FY30    FY35");
  for (const g of HBM_GENS) {
    const v = (y) => (hbmByGen[g][y] / 1e9).toFixed(2).padStart(7);
    console.log(`  ${g.padEnd(6)} ${v(2026)} ${v(2027)} ${v(2028)} ${v(2029)} ${v(2030)} ${v(2035)}`);
  }
  console.log(`  HBM_total ${(hbmFamily(2026) / 1e9).toFixed(2).padStart(7)} ${(hbmFamily(2027) / 1e9).toFixed(2).padStart(7)} ${(hbmFamily(2028) / 1e9).toFixed(2).padStart(7)} ${(hbmFamily(2029) / 1e9).toFixed(2).padStart(7)} ${(hbmFamily(2030) / 1e9).toFixed(2).padStart(7)} ${(hbmFamily(2035) / 1e9).toFixed(2).padStart(7)}`);

  console.log("\n=== UBS HBM bit-demand sanity gate ===");
  console.log(`  FY26 industry HBM demand: ${(hbmFamily(2026) / 1e9).toFixed(1)}B Gb (UBS 18.4B if industry; 36.1B if SK Hynix-only)`);
  console.log(`  FY27 industry HBM demand: ${(hbmFamily(2027) / 1e9).toFixed(1)}B Gb (UBS 24.7B if industry; 56.1B if SK Hynix-only)`);

  console.log("\n=== Top 5 HBM chips by FY26 demand ===");
  const fy26 = chips
    .map((c) => ({ chip: c.chip, gen: c.gen, demand: c.units[2026] * 1e6 * c.cap * 8 / 1e9 }))
    .sort((a, b) => b.demand - a.demand)
    .slice(0, 5);
  for (const c of fy26) {
    console.log(`  ${c.chip.padEnd(24)} ${c.gen.padEnd(6)} ${c.demand.toFixed(2)}B Gb`);
  }

  console.log("\n=== DRAM ex-HBM demand (B Gb) ===");
  console.log("                       FY26    FY27    FY28    FY29    FY30    FY35");
  for (const m of END_MARKETS) {
    const v = (y) => (dramByMarket[m][y] / 1e9).toFixed(0).padStart(7);
    console.log(`  ${m.padEnd(20)} ${v(2026)} ${v(2027)} ${v(2028)} ${v(2029)} ${v(2030)} ${v(2035)}`);
  }
  console.log(`  TOTAL                ${(dramTotal[2026] / 1e9).toFixed(0).padStart(7)} ${(dramTotal[2027] / 1e9).toFixed(0).padStart(7)} ${(dramTotal[2028] / 1e9).toFixed(0).padStart(7)} ${(dramTotal[2029] / 1e9).toFixed(0).padStart(7)} ${(dramTotal[2030] / 1e9).toFixed(0).padStart(7)} ${(dramTotal[2035] / 1e9).toFixed(0).padStart(7)}`);
  console.log(`  Davidson FY30 anchor 1066B → ratio ${(dramTotal[2030] / 1e9 / 1066).toFixed(2)}`);

  console.log("\n=== NAND demand (B Gb) ===");
  console.log("                       FY26    FY27    FY28    FY29    FY30    FY35");
  for (const t of NAND_TIERS) {
    const v = (y) => (nandByTier[t][y] / 1e9).toFixed(0).padStart(7);
    console.log(`  ${t.padEnd(20)} ${v(2026)} ${v(2027)} ${v(2028)} ${v(2029)} ${v(2030)} ${v(2035)}`);
  }
  console.log(`  TOTAL                ${(nandTotal[2026] / 1e9).toFixed(0).padStart(7)} ${(nandTotal[2027] / 1e9).toFixed(0).padStart(7)} ${(nandTotal[2028] / 1e9).toFixed(0).padStart(7)} ${(nandTotal[2029] / 1e9).toFixed(0).padStart(7)} ${(nandTotal[2030] / 1e9).toFixed(0).padStart(7)} ${(nandTotal[2035] / 1e9).toFixed(0).padStart(7)}`);
  console.log(`  Davidson FY30 1540B (excl G3.5) → ratio ${(nandTotal[2030] / 1e9 / 1540).toFixed(2)}`);
  // NAND total without G3.5 to compare against Davidson framework
  const nandWithoutG35 = (y) => nandTotal[y] - nandByTier.Inference_G3_5[y];
  console.log(`  FY30 NAND without G3.5: ${(nandWithoutG35(2030) / 1e9).toFixed(0)}B (Davidson 1540B → ratio ${(nandWithoutG35(2030) / 1e9 / 1540).toFixed(2)})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
