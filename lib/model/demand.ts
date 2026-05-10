// Phase B demand engine.
//
// Stage chain:
//   HBM:  per-chip units × capacity_GB × 8 = Gb_demand[chip][year]
//         → roll up by gen and by program (Accelerator)
//   DRAM_ex_HBM: sum across end markets
//   NAND:        sum across tiers
//   industryTotals merges into the same Product axis as supply
//   bitEffectiveHBMByGen multiplies HBM demand by Melius wafer-area ratio
//
// All math is referentially transparent.

import {
  ACCELERATORS,
  END_MARKETS,
  HBM_GENS,
  NAND_TIERS,
  PRODUCTS,
  YEARS,
  type Accelerator,
  type ByYear,
  type EndMarket,
  type HBMGen,
  type NANDTier,
  type Product,
  type Year,
} from "@/data/constants";
import type { DemandInputs, DemandOutputs, Gb } from "@/lib/types";

function emptyByYear(): ByYear<number> {
  const o = {} as ByYear<number>;
  for (const y of YEARS) o[y] = 0;
  return o;
}

export function demandModel(inputs: DemandInputs): DemandOutputs {
  // 1) HBM by chip / gen / program.
  const hbmByGen = {} as Record<HBMGen, ByYear<Gb>>;
  for (const g of HBM_GENS) hbmByGen[g] = emptyByYear();

  const hbmByChip: Record<string, ByYear<Gb>> = {};

  const hbmByProgram = {} as Record<Accelerator, ByYear<Gb>>;
  for (const p of ACCELERATORS) hbmByProgram[p] = emptyByYear();

  for (const row of inputs.hbmAccelerators) {
    hbmByChip[row.chip] = emptyByYear();
    for (const year of YEARS) {
      // Gb per chip = capacity_GB × 8 (8 bits/byte). Units in millions →
      // multiply by 1e6 to land in Gb.
      const gbPerChip = row.capacityGB * 8;
      const demand = row.unitsByYear[year] * 1e6 * gbPerChip;
      hbmByChip[row.chip][year] = demand;
      hbmByGen[row.gen][year] += demand;
      hbmByProgram[row.program][year] += demand;
    }
  }

  // 2) DRAM ex-HBM total per year (sum across end markets).
  const dramByMarket = {} as Record<EndMarket, ByYear<Gb>>;
  for (const m of END_MARKETS) {
    dramByMarket[m] = { ...inputs.dramByMarket[m] };
  }
  const dramTotal = emptyByYear();
  for (const year of YEARS) {
    for (const m of END_MARKETS) {
      dramTotal[year] += dramByMarket[m][year];
    }
  }

  // 3) NAND total per year (sum across tiers).
  const nandByTier = {} as Record<NANDTier, ByYear<Gb>>;
  for (const t of NAND_TIERS) {
    nandByTier[t] = { ...inputs.nandByTier[t] };
  }
  const nandTotal = emptyByYear();
  for (const year of YEARS) {
    for (const t of NAND_TIERS) {
      nandTotal[year] += nandByTier[t][year];
    }
  }

  // 4) Industry totals on the same Product axis as supply.
  const industryTotals = {} as Record<Product, ByYear<Gb>>;
  for (const p of PRODUCTS) industryTotals[p] = emptyByYear();
  for (const year of YEARS) {
    industryTotals.DRAM_ex_HBM[year] = dramTotal[year];
    industryTotals.NAND[year] = nandTotal[year];
    for (const g of HBM_GENS) {
      industryTotals[g][year] = hbmByGen[g][year];
    }
  }

  // 5) Bit-effective HBM demand: demand × wafer-area trade ratio.
  // Same shape as hbmByGen so Phase C tightness can divide by HBM family
  // supply directly.
  const bitEffectiveHBMByGen = {} as Record<HBMGen, ByYear<Gb>>;
  for (const g of HBM_GENS) {
    bitEffectiveHBMByGen[g] = emptyByYear();
    for (const year of YEARS) {
      bitEffectiveHBMByGen[g][year] =
        hbmByGen[g][year] * inputs.bitTradeRatio[g];
    }
  }

  return {
    hbmByGen,
    hbmByChip,
    hbmByProgram,
    dramByMarket,
    nandByTier,
    industryTotals,
    bitEffectiveHBMByGen,
  };
}

// Convenience: roll all HBM gens up to a single HBM family demand total.
export function hbmFamilyDemand(
  industryTotals: Record<Product, ByYear<Gb>>,
): ByYear<Gb> {
  const out = emptyByYear();
  for (const year of YEARS) {
    let sum = 0;
    for (const g of HBM_GENS) sum += industryTotals[g][year];
    out[year] = sum;
  }
  return out;
}
