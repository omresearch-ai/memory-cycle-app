// Phase C P&L engine.
//
// Per-maker, per-product, per-year revenue → GP → OpEx → OP → NI → EPS.
// Currency: maker-native (USD for Micron, KRW for SK Hynix / Samsung).
// All monetary values in MILLIONS of native currency.
//
// Revenue per maker per product per year:
//   bits_sold (Gb) × ASP (USD/Gb) × FX_rate_to_native = native millions
//
// (Note: ASP is in USD/Gb; if maker_currency=KRW, multiply by KRW_per_USD.
//  bits in Gb produces dollar amounts in $ — divide by 1e6 for $ millions.)
//
// GM is family-weighted (HBM, DRAM_ex_HBM, NAND), driven by inputs.gmByFamily.
// Scenario presets shift gmByFamily.base toward peak/sustained.

import {
  HBM_GENS,
  MAKERS,
  PRODUCTS,
  YEARS,
  type ByYear,
  type Maker,
  type Product,
  type ProductFamily,
} from "@/data/constants";
import type {
  ASPOutputs,
  PnLBlock,
  PnLInputs,
  PnLOutputs,
  SupplyOutputs,
} from "@/lib/types";

function emptyByYear(): ByYear<number> {
  const o = {} as ByYear<number>;
  for (const y of YEARS) o[y] = 0;
  return o;
}

function familyOf(product: Product): ProductFamily {
  if (product === "DRAM_ex_HBM") return "DRAM_ex_HBM";
  if (product === "NAND") return "NAND";
  return "HBM";
}

export function pnlModel(
  supply: SupplyOutputs,
  asp: ASPOutputs,
  inputs: PnLInputs,
): PnLOutputs {
  const perMaker = {} as Record<Maker, PnLBlock>;
  const krwPerUsd = inputs.fx.krwPerUsd;

  for (const maker of MAKERS) {
    const settings = inputs.perMaker[maker];
    const fxToNative = settings.currency === "KRW" ? krwPerUsd : 1;

    const revenueByProduct = {} as Record<Product, ByYear<number>>;
    const revenueTotal = emptyByYear();
    const grossProfit = emptyByYear();
    const weightedGM = emptyByYear();
    const opex = emptyByYear();
    const operatingProfit = emptyByYear();
    const netIncome = emptyByYear();
    const eps = emptyByYear();
    const bvpsByYear = emptyByYear();

    for (const p of PRODUCTS) revenueByProduct[p] = emptyByYear();

    for (const year of YEARS) {
      // Revenue: bits × ASP × FX → native millions ($/Gb × Gb × FX ÷ 1e6)
      let revYear = 0;
      // GP accumulator: sum of (revenue × family_GM) for weighted GM calc
      let gpYear = 0;
      for (const p of PRODUCTS) {
        const bits = supply.outputByMakerByProduct[maker][p][year];
        const aspUSD = asp.aspByProduct[p][year];
        const revNative = (bits * aspUSD * fxToNative) / 1e6;
        revenueByProduct[p][year] = revNative;
        revYear += revNative;

        const fam = familyOf(p);
        // Family GM band collapses to a single value here. Scenario presets
        // either shift `base` between peak/sustained, or set `byYear[year]`
        // for year-scoped compression (e.g., Bear-C FY27-28 GM hit).
        const famBand = inputs.gmByFamily[fam];
        const fgm = famBand.byYear?.[year] ?? famBand.base;
        // Phase O1: per-maker GM modifier (yield/process leadership).
        const mod = settings.gmModifier?.[fam] ?? 1;
        gpYear += revNative * fgm * mod;
      }
      revenueTotal[year] = revYear;
      grossProfit[year] = gpYear;
      weightedGM[year] = revYear > 0 ? gpYear / revYear : 0;

      const ox = revYear * settings.opexPct;
      opex[year] = ox;
      const op = gpYear - ox;
      operatingProfit[year] = op;
      const ni = op * (1 - settings.taxRate);
      netIncome[year] = ni;
      const sh = settings.shares[year];
      eps[year] = sh > 0 ? ni / sh : 0;
    }

    // BVPS: start from initial, accumulate retained EPS each year
    // (assume 100% retention — no dividend / buyback adjustment).
    let bvps = settings.initialBVPS;
    for (const year of YEARS) {
      bvps = bvps + eps[year];
      bvpsByYear[year] = bvps;
    }

    perMaker[maker] = {
      revenueByProduct,
      revenueTotal,
      grossProfit,
      weightedGM,
      opex,
      operatingProfit,
      netIncome,
      eps,
      bvpsByYear,
    };
  }

  return { perMaker };
}
