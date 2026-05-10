// Reads workbook.xlsx → emits data/defaults.ts as a typed DEFAULT_INPUTS
// object. The workbook is the source of truth: edit there, re-extract here.

import ExcelJS from "exceljs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs/promises";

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
const ACCELERATORS = [
  "Hopper", "Blackwell", "Rubin", "Rubin_Ultra", "Feynman",
  "MI300_325", "MI355_450", "TPU_v7", "TPU_v8",
  "Trainium_3", "MAIA", "Other_ASICs",
];

function emptyByYear(initial = 0) {
  const obj = {};
  for (const y of YEARS) obj[y] = initial;
  return obj;
}

async function main() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const wbPath = path.join(__dirname, "..", "workbook.xlsx");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(wbPath);

  // ---- EUV_Inventory ----
  const euvInventory = {};
  for (const m of MAKERS) euvInventory[m] = emptyByYear();
  {
    const ws = wb.getWorksheet("EUV_Inventory");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const maker = row.getCell(1).value;
      if (!MAKERS.includes(maker)) return;
      YEARS.forEach((y, i) => {
        const v = row.getCell(2 + i).value;
        euvInventory[maker][y] = Number(v ?? 0);
      });
    });
  }

  // ---- Wafer_Capacity (per-year mix; one row per maker × family) ----
  // Sheet layout: Maker | Family | 2026 | 2027 | ... | 2035 | Source.
  const waferMix = {};
  for (const m of MAKERS) {
    waferMix[m] = {};
    for (const y of YEARS) waferMix[m][y] = { DRAM_ex_HBM: 0, HBM: 0, NAND: 0 };
  }
  {
    const ws = wb.getWorksheet("Wafer_Capacity");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const maker = row.getCell(1).value;
      const family = row.getCell(2).value;
      if (!MAKERS.includes(maker) || !FAMILIES.includes(family)) return;
      YEARS.forEach((y, i) => {
        waferMix[maker][y][family] = Number(row.getCell(3 + i).value ?? 0);
      });
    });
    // Validate sums = 1.0 per (maker, year). A bad workbook should fail loud
    // here rather than silently producing miscalibrated bits.
    for (const m of MAKERS) {
      for (const y of YEARS) {
        const s =
          waferMix[m][y].DRAM_ex_HBM +
          waferMix[m][y].HBM +
          waferMix[m][y].NAND;
        if (Math.abs(s - 1.0) > 1e-6) {
          throw new Error(
            `Wafer_Capacity row sum ${s} for ${m}/${y} (expected 1.0)`,
          );
        }
      }
    }
  }

  // ---- HBM_Gen_Mix (per maker per year) ----
  // Sheet columns: Maker | Year | HBM3 | HBM3E | HBM4 | HBM4E | HBM5.
  // HBM3 column is zero everywhere — included for product-axis completeness.
  const hbmGenMix = {};
  for (const m of MAKERS) {
    hbmGenMix[m] = {};
    for (const y of YEARS) {
      hbmGenMix[m][y] = { HBM3: 0, HBM3E: 0, HBM4: 0, HBM4E: 0, HBM5: 0 };
    }
  }
  {
    const ws = wb.getWorksheet("HBM_Gen_Mix");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const maker = row.getCell(1).value;
      const year = Number(row.getCell(2).value);
      if (!MAKERS.includes(maker) || !YEARS.includes(year)) return;
      hbmGenMix[maker][year] = {
        HBM3: Number(row.getCell(3).value ?? 0),
        HBM3E: Number(row.getCell(4).value ?? 0),
        HBM4: Number(row.getCell(5).value ?? 0),
        HBM4E: Number(row.getCell(6).value ?? 0),
        HBM5: Number(row.getCell(7).value ?? 0),
      };
    });
  }

  // ---- Bits_Per_Wafer ----
  const bitsPerWafer = {
    DRAM_ex_HBM: emptyByYear(),
    HBM: emptyByYear(),
    NAND: emptyByYear(),
  };
  {
    const ws = wb.getWorksheet("Bits_Per_Wafer");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const family = row.getCell(1).value;
      if (!FAMILIES.includes(family)) return;
      YEARS.forEach((y, i) => {
        bitsPerWafer[family][y] = Number(row.getCell(2 + i).value ?? 0);
      });
    });
  }

  // ---- Yields ----
  const yields = {};
  for (const m of MAKERS) {
    yields[m] = {};
    for (const y of YEARS) yields[m][y] = { DRAM_ex_HBM: 0, HBM: 0, NAND: 0 };
  }
  {
    const ws = wb.getWorksheet("Yields");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const maker = row.getCell(1).value;
      const family = row.getCell(2).value;
      if (!MAKERS.includes(maker) || !FAMILIES.includes(family)) return;
      YEARS.forEach((y, i) => {
        yields[maker][y][family] = Number(row.getCell(3 + i).value ?? 0);
      });
    });
  }

  // ---- HBM_Demand (Phase B) ----
  const hbmAccelerators = [];
  {
    const ws = wb.getWorksheet("HBM_Demand");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const chip = row.getCell(1).value;
      const program = row.getCell(2).value;
      const vendor = row.getCell(3).value;
      const gen = row.getCell(4).value;
      const stacks = Number(row.getCell(5).value ?? 0);
      const capacityGB = Number(row.getCell(6).value ?? 0);
      if (!chip || !ACCELERATORS.includes(program)) return;
      const unitsByYear = {};
      YEARS.forEach((y, i) => {
        unitsByYear[y] = Number(row.getCell(7 + i).value ?? 0);
      });
      hbmAccelerators.push({
        chip,
        program,
        vendor,
        gen,
        stacks,
        capacityGB,
        unitsByYear,
      });
    });
  }

  // ---- DRAM_Demand (Phase B) ----
  const dramByMarket = {};
  for (const m of END_MARKETS) dramByMarket[m] = emptyByYear();
  {
    const ws = wb.getWorksheet("DRAM_Demand");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const market = row.getCell(1).value;
      if (!END_MARKETS.includes(market)) return;
      YEARS.forEach((y, i) => {
        // DRAM_Demand sheet stores values in BILLIONS of Gb (B Gb).
        // Convert to Gb to keep model arithmetic in a single unit.
        dramByMarket[market][y] = Number(row.getCell(2 + i).value ?? 0) * 1e9;
      });
    });
  }

  // ---- NAND_Demand (Phase B) ----
  const nandByTier = {};
  for (const t of NAND_TIERS) nandByTier[t] = emptyByYear();
  {
    const ws = wb.getWorksheet("NAND_Demand");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const tier = row.getCell(1).value;
      if (!NAND_TIERS.includes(tier)) return;
      YEARS.forEach((y, i) => {
        nandByTier[tier][y] = Number(row.getCell(2 + i).value ?? 0) * 1e9;
      });
    });
  }

  // ---- Bit_Trade_Ratio (Phase B) ----
  const bitTradeRatio = { HBM3: 0, HBM3E: 0, HBM4: 0, HBM4E: 0, HBM5: 0 };
  {
    const ws = wb.getWorksheet("Bit_Trade_Ratio");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const gen = row.getCell(1).value;
      if (!HBM_GENS.includes(gen)) return;
      bitTradeRatio[gen] = Number(row.getCell(2).value ?? 0);
    });
  }

  // ---- ASP_Path (Phase C) ----
  const ASP_PRODUCTS = [
    "DRAM_ex_HBM", "HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5", "NAND",
  ];
  const aspPath = {};
  for (const p of ASP_PRODUCTS) aspPath[p] = emptyByYear();
  {
    const ws = wb.getWorksheet("ASP_Path");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const product = row.getCell(1).value;
      if (!ASP_PRODUCTS.includes(product)) return;
      YEARS.forEach((y, i) => {
        aspPath[product][y] = Number(row.getCell(2 + i).value ?? 0);
      });
    });
  }

  // ---- GM_by_Family (Phase C) ----
  const gmByFamily = {};
  {
    const ws = wb.getWorksheet("GM_by_Family");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const fam = row.getCell(1).value;
      if (!FAMILIES.includes(fam)) return;
      gmByFamily[fam] = {
        base: Number(row.getCell(2).value ?? 0),
        peak: Number(row.getCell(3).value ?? 0),
        sustained: Number(row.getCell(4).value ?? 0),
      };
    });
  }

  // ---- PnL_Settings (Phase C) ----
  const perMakerPnL = {};
  {
    const ws = wb.getWorksheet("PnL_Settings");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const maker = row.getCell(1).value;
      if (!MAKERS.includes(maker)) return;
      const currency = row.getCell(2).value;
      const opexPct = Number(row.getCell(3).value ?? 0);
      const taxRate = Number(row.getCell(4).value ?? 0);
      const shares = {};
      YEARS.forEach((y, i) => {
        shares[y] = Number(row.getCell(5 + i).value ?? 0);
      });
      const initialBVPS = Number(row.getCell(15).value ?? 0);
      const gmMod = {
        DRAM_ex_HBM: Number(row.getCell(16).value ?? 1),
        HBM: Number(row.getCell(17).value ?? 1),
        NAND: Number(row.getCell(18).value ?? 1),
      };
      perMakerPnL[maker] = {
        currency,
        opexPct,
        taxRate,
        shares,
        initialBVPS,
        gmModifier: gmMod,
      };
    });
  }

  // ---- FX_Rates (Phase C) ----
  let krwPerUsd = 1440;
  {
    const ws = wb.getWorksheet("FX_Rates");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const pair = row.getCell(1).value;
      if (pair === "KRW_per_USD") {
        krwPerUsd = Number(row.getCell(2).value ?? krwPerUsd);
      }
    });
  }

  // ---- Valuation_Refs (Phase C) ----
  // Multiple rows per ticker (one per framework). Group into TickerValuationRef.
  const refsByTicker = {};
  {
    const ws = wb.getWorksheet("Valuation_Refs");
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const ticker = row.getCell(1).value;
      const maker = row.getCell(2).value;
      const currency = row.getCell(3).value;
      const currentPrice = Number(row.getCell(4).value ?? 0);
      const sharesOutstanding = Number(row.getCell(5).value ?? 0);
      const framework = row.getCell(6).value;
      const multiplier = Number(row.getCell(7).value ?? 0);
      if (!ticker) return;
      if (!refsByTicker[ticker]) {
        refsByTicker[ticker] = {
          ticker,
          maker,
          currency,
          currentPrice,
          sharesOutstanding,
          frameworks: [],
        };
      }
      refsByTicker[ticker].frameworks.push({ framework, multiplier });
    });
  }
  const valuationRefs = Object.values(refsByTicker);

  const defaults = {
    supply: { euvInventory, waferMix, hbmGenMix, bitsPerWafer, yields },
    demand: { hbmAccelerators, dramByMarket, nandByTier, bitTradeRatio },
    pnl: {
      aspPath,
      gmByFamily,
      perMaker: perMakerPnL,
      fx: { krwPerUsd },
      valuationRefs,
    },
    scenario: "base-consensus",
  };

  const banner = `// AUTO-GENERATED by scripts/extract-defaults.mjs from workbook.xlsx.\n// Do not edit by hand — edit the workbook and re-run \`npm run workbook:extract\`.\n`;
  const body = `${banner}\nimport type { ModelInputs } from "@/lib/types";\n\nexport const DEFAULT_INPUTS: ModelInputs = ${JSON.stringify(
    defaults,
    null,
    2,
  )};\n`;
  const out = path.join(__dirname, "..", "data", "defaults.ts");
  await fs.writeFile(out, body);
  console.log("wrote", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
