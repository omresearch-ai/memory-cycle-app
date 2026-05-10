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

// ---- ASP / P&L / Valuation inputs (Phase C) -------------------------------

export type Currency = "USD" | "KRW";

export interface PnLSettings {
  currency: Currency;
  opexPct: number;        // OpEx as fraction of revenue
  taxRate: number;        // Effective tax rate
  shares: ByYear<number>; // Diluted shares (millions), per year
  initialBVPS: number;    // Book value per share at start of FY26
  // Phase O1: per-maker GM modifier per family. Default 1.0; deviations
  // capture per-maker yield/process leadership (e.g., MU stronger DRAM,
  // SK Hynix stronger HBM, Samsung HBM4 yield catch-up).
  gmModifier?: { DRAM_ex_HBM: number; HBM: number; NAND: number };
}

export interface ValuationFramework {
  framework: string;          // e.g., "davidson_PE_FY30"
  multiplier: number;
}

export interface ValuationRef {
  ticker: string;             // e.g., "MU"
  maker: Maker;
  currency: Currency;
  currentPrice: number;
  sharesOutstanding: number;  // millions
  frameworks: ValuationFramework[];
}

// Phase F: per-framework PE compression knobs. 1.0 = no compression.
// Bears typically <1.0; bulls can go >1.0. Surfaced in Sensitivity panel.
export interface PEMultipliers {
  davidson: number;
  melius: number;
  hsbc: number;
  ubs: number;
  bernstein: number;
  bottomsup: number;
}

export interface PnLInputs {
  // Per-framework PE multiplier compressors (Phase F). Default all 1.0.
  peMultipliers?: PEMultipliers;
  // Per-product per-year base ASPs in USD/Gb. KRW makers use the FX rate.
  aspPath: Record<Product, ByYear<number>>;

  // Per-family GM bands. Base case used directly; scenario presets may
  // override to peak (bull) or sustained (bear). Optional `byYear` overrides
  // `base` for specific years (used by Bear-C: AI Capex Pause for FY27-28
  // GM compression).
  gmByFamily: Record<
    "HBM" | "DRAM_ex_HBM" | "NAND",
    {
      base: number;
      peak: number;
      sustained: number;
      byYear?: Partial<Record<Year, number>>;
    }
  >;

  // Per-maker P&L settings (currency, opex, tax, shares, BVPS).
  perMaker: Record<Maker, PnLSettings>;

  // FX rates. Only KRW_per_USD used currently.
  fx: { krwPerUsd: number };

  // Public valuation references (current price, multiplier anchors).
  valuationRefs: ValuationRef[];
}

// ---- ASP / P&L / Valuation outputs ----------------------------------------

export interface BalanceOutputs {
  // Raw tightness: demand / supply per product per year.
  rawTightness: Record<Product, ByYear<number>>;
  // Bit-effective tightness for HBM gens (× wafer-area trade ratio).
  bitEffectiveHBMTightness: Record<HBMGen, ByYear<number>>;
}

export interface ASPOutputs {
  // Effective ASP after scenario overrides applied. USD/Gb.
  aspByProduct: Record<Product, ByYear<number>>;
}

export interface PnLBlock {
  // All in maker-native currency (millions of native units).
  revenueByProduct: Record<Product, ByYear<number>>;
  revenueTotal: ByYear<number>;
  grossProfit: ByYear<number>;
  weightedGM: ByYear<number>;
  opex: ByYear<number>;
  operatingProfit: ByYear<number>;
  netIncome: ByYear<number>;
  eps: ByYear<number>;
  bvpsByYear: ByYear<number>; // book value per share at end of each year
}

export interface PnLOutputs {
  perMaker: Record<Maker, PnLBlock>;
}

export interface ValuationResult {
  framework: string;
  pt: number; // in maker-native currency
  ptUSD: number; // converted to USD via FX
}

export interface TickerValuation {
  ticker: string;
  maker: Maker;
  currency: Currency;
  currentPrice: number;
  results: ValuationResult[]; // one per framework
  range: { bear: number; base: number; bull: number }; // PT in native currency
  rangeUSD: { bear: number; base: number; bull: number };
  upsideUSD: { bear: number; base: number; bull: number }; // (PT/currentPrice in USD - 1)
}

export interface ValuationOutputs {
  byTicker: Record<string, TickerValuation>;
}

// ---- Scenario knob -------------------------------------------------------

// Scenarios are applied as transformations on ModelInputs. The stored
// Scenario is identifiable; PRESETS in data/presets.ts produce the actual
// transform. Three distinct bear theses replace the prior single
// "cyclical-bear":
//   bear-samsung-flood — Samsung HBM4 yield catch-up + LTA break
//   bear-china-overcap — CXMT 3-5x scaling, commodity DRAM/NAND collapse
//   bear-ai-capex-pause — Hyperscaler capex pause 1-2 quarters
// Phase F: 12-scenario taxonomy. Bull cluster (3), Base cluster (2),
// Bear cluster (5), Custom (2 — saved + composer scratch).
export type ScenarioId =
  | "davidson-bull"
  | "melius-aggressive"
  | "super-cycle"
  | "base-consensus"        // Phase N1: now "Calibrated Base" (was raw passthrough)
  | "workbook-defaults"     // Phase N1: raw passthrough, no calibration
  | "sell-side-median"
  | "bear-samsung-flood"
  | "bear-china-overcap"
  | "bear-ai-capex-pause"
  | "bear-cyclical-crash"
  | "bear-geopolitical"
  | "pe-de-rate"            // Phase N2: pure multiple compression
  | "user-saved"
  | "custom";

// ---- Aggregated input / output -------------------------------------------

export interface ModelInputs {
  supply: SupplyInputs;
  demand: DemandInputs;
  pnl: PnLInputs;
  scenario: ScenarioId;
}

export interface ModelOutputs {
  supply: SupplyOutputs;
  demand: DemandOutputs;
  balance: BalanceOutputs;
  asp: ASPOutputs;
  pnl: PnLOutputs;
  valuation: ValuationOutputs;
}
