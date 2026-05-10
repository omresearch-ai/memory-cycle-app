// Single source of truth for input/output shapes. The model is pure: each
// stage takes Inputs (and earlier-stage Outputs) and returns plain objects.
// Phase A populates supply-side; Phase B adds demand. ASP/P&L/Valuation
// extend in Phase C.

import type {
  Accelerator,
  ByYear,
  EndMarket,
  HBMGen,
  Maker,
  NANDTier,
  Product,
  ProductFamily,
  Year,
} from "@/data/constants";

export type { Accelerator, EndMarket, HBMGen, Maker, NANDTier, Product, Year };

// All bit quantities are in Gb (gigabits) unless suffixed otherwise.
export type Gb = number;

// ---- Supply-side inputs (Phase A) ----------------------------------------

export interface SupplyInputs {
  // Per-maker EUV install base, machine count, by year.
  euvInventory: Record<Maker, ByYear<number>>;

  // Per-maker mix across the three product families. Sums to 1.0 per maker per
  // year. HBM is then split into gens by `hbmGenMix`.
  waferMix: Record<Maker, ByYear<Record<ProductFamily, number>>>;

  // Per-maker, per-year HBM generation mix. Sums to 1.0 per maker per year.
  hbmGenMix: Record<Maker, ByYear<Record<HBMGen, number>>>;

  // Industry-blended bits per wafer, by product family, by year.
  bitsPerWafer: Record<ProductFamily, ByYear<number>>;

  // Per-maker yield by product family by year (0..1).
  yields: Record<Maker, ByYear<Record<ProductFamily, number>>>;
}

// ---- Supply-side outputs --------------------------------------------------

export interface SupplyOutputs {
  // Total wafer-starts per maker per year (across all products).
  waferStartsByMaker: Record<Maker, ByYear<number>>;

  // Yield-adjusted bit production per maker per product per year.
  outputByMakerByProduct: Record<Maker, Record<Product, ByYear<Gb>>>;

  // Industry rollup per product per year.
  industryTotals: Record<Product, ByYear<Gb>>;

  // Per-maker bit share of industry totals (0..1) per product per year.
  perMakerShares: Record<Product, Record<Maker, ByYear<number>>>;
}

// ---- Demand-side inputs (Phase B) ----------------------------------------

// One row per accelerator chip / SKU. Multiple rows can share a `program`
// (the canonical Accelerator id) when a program transitions HBM gens
// mid-horizon — e.g., Trainium 3 has both an HBM3E variant (early years)
// and an HBM4 variant (later years).
export interface HBMAcceleratorRow {
  chip: string;
  program: Accelerator;
  vendor: string;
  gen: HBMGen;
  stacks: number;
  capacityGB: number;
  unitsByYear: ByYear<number>; // millions of units
}

export interface DemandInputs {
  hbmAccelerators: HBMAcceleratorRow[];
  dramByMarket: Record<EndMarket, ByYear<Gb>>;
  nandByTier: Record<NANDTier, ByYear<Gb>>;
  bitTradeRatio: Record<HBMGen, number>;
}

// ---- Demand-side outputs --------------------------------------------------

export interface DemandOutputs {
  // HBM demand rolled up by gen, by chip, and by program (Accelerator).
  hbmByGen: Record<HBMGen, ByYear<Gb>>;
  hbmByChip: Record<string, ByYear<Gb>>;
  hbmByProgram: Record<Accelerator, ByYear<Gb>>;

  // DRAM ex-HBM and NAND demand by sub-segment.
  dramByMarket: Record<EndMarket, ByYear<Gb>>;
  nandByTier: Record<NANDTier, ByYear<Gb>>;

  // Industry totals per product per year — same shape as supply
  // industryTotals so a balance/tightness join in Phase C is trivial.
  industryTotals: Record<Product, ByYear<Gb>>;

  // HBM demand × wafer-area trade ratio (Melius). Phase C uses this against
  // HBM family supply to compute effective tightness on shared wafer area.
  bitEffectiveHBMByGen: Record<HBMGen, ByYear<Gb>>;
}

// ---- Aggregated input / output (extends in later phases) ------------------

export interface ModelInputs {
  supply: SupplyInputs;
  demand: DemandInputs;
}

export interface ModelOutputs {
  supply: SupplyOutputs;
  demand: DemandOutputs;
}
