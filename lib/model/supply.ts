// EUV-to-bit supply engine.
//
// Stage chain:
//   EUV machines (per maker, per year)
//     ÷ EUV_TOOLS_PER_GW = GW of capacity
//     × WAFERS_PER_GW_PER_YEAR = wafer-starts (across all products)
//     × waferMix[family] = wafer-starts by product family
//     × hbmGenMix[gen] (within HBM family) = wafer-starts by product (HBM gen)
//     × bitsPerWafer[family] × yields[maker][family] = yield-adjusted Gb
//
// All math is referentially transparent — no IO, no time, no mutation.

import {
  EUV_TOOLS_PER_GW,
  HBM_GENS,
  MAKERS,
  PRODUCTS,
  WAFERS_PER_GW_PER_YEAR,
  YEARS,
  type ByYear,
  type Maker,
  type Product,
  type ProductFamily,
  type Year,
} from "@/data/constants";
import type { Gb, SupplyInputs, SupplyOutputs } from "@/lib/types";

function emptyByYear(initial = 0): ByYear<number> {
  const o = {} as ByYear<number>;
  for (const y of YEARS) o[y] = initial;
  return o;
}

function familyForProduct(product: Product): ProductFamily {
  if (product === "DRAM_ex_HBM") return "DRAM_ex_HBM";
  if (product === "NAND") return "NAND";
  return "HBM";
}

function hbmGenShareFor(
  inputs: SupplyInputs,
  maker: Maker,
  year: Year,
  product: Product,
): number {
  // For non-HBM products this collapses to 1.0 (the family carries the full mix).
  if (product === "DRAM_ex_HBM" || product === "NAND") return 1.0;
  return inputs.hbmGenMix[maker][year][product];
}

export function supplyModel(inputs: SupplyInputs): SupplyOutputs {
  // 1) Wafer-starts per maker per year (across all products).
  const waferStartsByMaker = {} as Record<Maker, ByYear<number>>;
  for (const maker of MAKERS) {
    waferStartsByMaker[maker] = emptyByYear();
    for (const year of YEARS) {
      const euv = inputs.euvInventory[maker][year];
      const gw = euv / EUV_TOOLS_PER_GW;
      waferStartsByMaker[maker][year] = gw * WAFERS_PER_GW_PER_YEAR;
    }
  }

  // 2) Yield-adjusted bit production by product.
  const outputByMakerByProduct = {} as Record<
    Maker,
    Record<Product, ByYear<Gb>>
  >;
  for (const maker of MAKERS) {
    outputByMakerByProduct[maker] = {} as Record<Product, ByYear<Gb>>;
    for (const product of PRODUCTS) {
      outputByMakerByProduct[maker][product] = emptyByYear();
    }
    for (const year of YEARS) {
      const totalWafers = waferStartsByMaker[maker][year];
      const mix = inputs.waferMix[maker][year];
      const yieldsM = inputs.yields[maker][year];
      for (const product of PRODUCTS) {
        const family = familyForProduct(product);
        const familyShare = mix[family];
        const genShare = hbmGenShareFor(inputs, maker, year, product);
        const wafers = totalWafers * familyShare * genShare;
        const bpw = inputs.bitsPerWafer[family][year];
        const yld = yieldsM[family];
        outputByMakerByProduct[maker][product][year] = wafers * bpw * yld;
      }
    }
  }

  // 3) Industry totals per product per year.
  const industryTotals = {} as Record<Product, ByYear<Gb>>;
  for (const product of PRODUCTS) {
    industryTotals[product] = emptyByYear();
    for (const year of YEARS) {
      let sum = 0;
      for (const maker of MAKERS) {
        sum += outputByMakerByProduct[maker][product][year];
      }
      industryTotals[product][year] = sum;
    }
  }

  // 4) Per-maker bit shares per product per year.
  const perMakerShares = {} as Record<Product, Record<Maker, ByYear<number>>>;
  for (const product of PRODUCTS) {
    perMakerShares[product] = {} as Record<Maker, ByYear<number>>;
    for (const maker of MAKERS) {
      perMakerShares[product][maker] = emptyByYear();
    }
    for (const year of YEARS) {
      const total = industryTotals[product][year];
      if (total === 0) continue;
      for (const maker of MAKERS) {
        perMakerShares[product][maker][year] =
          outputByMakerByProduct[maker][product][year] / total;
      }
    }
  }

  return {
    waferStartsByMaker,
    outputByMakerByProduct,
    industryTotals,
    perMakerShares,
  };
}

// Convenience: roll HBM gens up to a single HBM family bit total.
export function hbmFamilyTotal(
  industryTotals: Record<Product, ByYear<Gb>>,
): ByYear<Gb> {
  const out = {} as ByYear<Gb>;
  for (const year of YEARS) {
    let sum = 0;
    for (const gen of HBM_GENS) sum += industryTotals[gen][year];
    out[year] = sum;
  }
  return out;
}
