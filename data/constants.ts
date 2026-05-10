// Single source of truth for enums + ordered domain lists used across the app.
// Values come from Davidson "Long Live the Memory" (Apr 28 2026), UBS SK Hynix
// Key Call (Apr 23 2026), Bernstein, Melius, JPM, HSBC. See ALPHA section of
// the build prompt for citations.

export const YEARS = [
  2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035,
] as const;
export type Year = (typeof YEARS)[number];

export const MAKERS = [
  "Samsung",
  "SK_Hynix",
  "Micron",
  "CXMT",
  "YMTC",
  "Kioxia_Sandisk",
  "Others",
] as const;
export type Maker = (typeof MAKERS)[number];

// Product is the unit at which we compute supply, demand, and ASP.
// HBM is split by generation because ASP, GM, and demand profile diverge.
// HBM3 is included for demand-side completeness (Hopper still consumes it
// through FY28) — supply is zero from FY26 onward, by which point industry
// HBM3 production has shifted to HBM3E.
export const PRODUCTS = [
  "DRAM_ex_HBM",
  "HBM3",
  "HBM3E",
  "HBM4",
  "HBM4E",
  "HBM5",
  "NAND",
] as const;
export type Product = (typeof PRODUCTS)[number];

export const HBM_GENS = ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"] as const;
export type HBMGen = (typeof HBM_GENS)[number];

// Used for industry-level rollups (Wafer_Capacity sheet stores HBM as a single
// column; the gen sub-mix rolls into PRODUCTS for downstream pricing).
export const PRODUCT_FAMILY = ["DRAM_ex_HBM", "HBM", "NAND"] as const;
export type ProductFamily = (typeof PRODUCT_FAMILY)[number];

export const END_MARKETS = [
  "AI_server",
  "Traditional_server",
  "Mobile",
  "PC",
  "Auto_IoT",
] as const;
export type EndMarket = (typeof END_MARKETS)[number];

export const NAND_TIERS = [
  "Enterprise_G3",
  "Inference_G3_5",
  "Client",
  "Embedded_industrial",
] as const;
export type NANDTier = (typeof NAND_TIERS)[number];

export const ACCELERATORS = [
  "Hopper",
  "Blackwell",
  "Rubin",
  "Rubin_Ultra",
  "Feynman",
  "MI300_325",
  "MI355_450",
  "TPU_v7",
  "TPU_v8",
  "Trainium_3",
  "MAIA",
  "Other_ASICs",
] as const;
export type Accelerator = (typeof ACCELERATORS)[number];

// Current market prices (updated 2026-05-10). Used as upside-anchor across
// MU + SK Hynix valuation frameworks. Workbook Valuation_Refs row.price
// values mirror these — keep in sync.
export const CURRENT_PRICES = {
  MU_USD: 757,
  SK_HYNIX_KRW: 1_686_000,
  SAMSUNG_KRW: 268_500,
  // 1 KRW = 0.00068 USD → 1 USD ≈ 1,471 KRW.
  KRW_PER_USD: 1471,
} as const;

// EUV tools per GW of capacity (Davidson).
export const EUV_TOOLS_PER_GW = 3.5;

// Wafers per GW per year. Davidson FY30: 750 EUV / 3.5 = 214 GW;
// (36M DRAM + 14M NAND) wafer-starts/yr / 214 GW ≈ 233,600 wafers per GW.
// Held flat across years in Phase A; wafer-start growth is captured by the
// EUV install base growth.
export const WAFERS_PER_GW_PER_YEAR = 233_600;

export type ByYear<T> = Record<Year, T>;
