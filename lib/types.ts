// Single source of truth for input/output shapes. The model is pure: each
// stage takes Inputs (and earlier-stage Outputs) and returns plain objects.
// Phase A only populates supply-side; demand/asp/pnl/valuation extend in
// later phases.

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

// ---- Aggregated input / output (extends in later phases) ------------------

export interface ModelInputs {
  supply: SupplyInputs;
}

export interface ModelOutputs {
  supply: SupplyOutputs;
}
