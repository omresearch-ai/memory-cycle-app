// Phase K — broker estimates, historical cycles, peer cross-reads.
// Pre-populated from build-prompt citations.

export interface BrokerEstimate {
  broker: string;
  ticker: "MU" | "SK_Hynix";
  pt: number; // native currency
  currency: "USD" | "KRW";
  methodology: string;
  date: string;
  fy26Eps?: number;
  fy27Eps?: number;
  fy30Eps?: number;
  flag: "bull" | "base" | "bear";
}

export const BROKER_ESTIMATES: BrokerEstimate[] = [
  // MU
  {
    broker: "Davidson", ticker: "MU", pt: 1000, currency: "USD",
    methodology: "10× EPS_FY30 / 1.331", date: "2026-04-28",
    fy26Eps: 58.37, fy30Eps: 139.0, flag: "bull",
  },
  {
    broker: "Melius", ticker: "MU", pt: 700, currency: "USD",
    methodology: "6.5× EPS_FY28", date: "2026-04-27",
    fy26Eps: 57.95, fy27Eps: 75, flag: "bull",
  },
  {
    broker: "HSBC", ticker: "MU", pt: 750, currency: "USD",
    methodology: "3.0× avg(BVPS_FY27, BVPS_FY28)", date: "2026-04-20",
    fy26Eps: 55, flag: "base",
  },
  // SK Hynix
  {
    broker: "UBS", ticker: "SK_Hynix", pt: 1_800_000, currency: "KRW",
    methodology: "3.14× BVPS_FY26", date: "2026-04-23",
    fy26Eps: 87408, flag: "bull",
  },
  {
    broker: "Bernstein", ticker: "SK_Hynix", pt: 1_150_000, currency: "KRW",
    methodology: "~14× EPS_FY26 (TTM)", date: "2026-04-23",
    fy26Eps: 82143, flag: "base",
  },
  {
    broker: "JPM", ticker: "SK_Hynix", pt: 1_300_000, currency: "KRW",
    methodology: "Mid-cycle PE × FY27 EPS", date: "2026-04-24",
    fy26Eps: 80000, flag: "base",
  },
];

// ----- Historical cycles ---------------------------------------------------

export interface HistoricalCycle {
  name: string;
  trough: string; // year-month
  peak: string;
  troughEnd: string;
  aspMagnitude: string;
  muStockPeak: string; // qualitative
  catalyst: string;
}

export const HISTORICAL_CYCLES: HistoricalCycle[] = [
  {
    name: "CY11-13 DRAM consolidation",
    trough: "2012-Q4",
    peak: "2013-Q3",
    troughEnd: "2014-Q1",
    aspMagnitude: "DRAM ASP +60% peak vs trough",
    muStockPeak: "MU $25 (vs $5 trough)",
    catalyst: "Elpida bankruptcy → 3-supplier oligopoly (Samsung, Hynix, Micron)",
  },
  {
    name: "CY16-18 DDR4 cycle peak",
    trough: "2016-Q3",
    peak: "2018-Q3",
    troughEnd: "2019-Q4",
    aspMagnitude: "DRAM ASP +90% peak; NAND +50%",
    muStockPeak: "MU $63 (vs $11 trough)",
    catalyst: "Cloud + smartphone demand step-change",
  },
  {
    name: "CY20-22 COVID demand spike",
    trough: "2020-Q1",
    peak: "2022-Q1",
    troughEnd: "2023-Q4",
    aspMagnitude: "DRAM +40% peak; NAND +30%",
    muStockPeak: "MU $96 (vs $35 trough); -57% drawdown 2022-2023",
    catalyst: "WFH demand, server capex, then sharp inventory correction",
  },
  {
    name: "CY24-26 HBM emergence + AI cycle",
    trough: "2023-Q4",
    peak: "TBD (model: bull = 2030)",
    troughEnd: "TBD",
    aspMagnitude: "HBM +200% YoY; DRAM ASP +60% YoY 1Q26 (Bernstein)",
    muStockPeak: "MU $757 currently (2026-05-10); bull case $1,000+",
    catalyst: "NVIDIA accelerator demand → HBM TAM step-change; G3.5 NAND",
  },
];

// ----- Peer cross-reads ----------------------------------------------------

export interface PeerRead {
  ticker: string;
  name: string;
  category: "EUV equipment" | "Process equipment" | "Advanced packaging" | "Optical";
  latestQtr: string;
  signal: string;
}

export const PEER_READS: PeerRead[] = [
  {
    ticker: "ASML", name: "ASML",
    category: "EUV equipment",
    latestQtr: "1Q26 bookings +15% QoQ",
    signal: "Memory makers ramping EUV capacity adds — bullish HBM/DRAM supply growth FY27+",
  },
  {
    ticker: "AMAT", name: "Applied Materials",
    category: "Process equipment",
    latestQtr: "1Q26 memory rev +28% YoY",
    signal: "Capex inflection at memory clients — confirms cycle ramp",
  },
  {
    ticker: "AMKR", name: "Amkor Technology",
    category: "Advanced packaging",
    latestQtr: "1Q26 advanced packaging mix +400bp",
    signal: "CoWoS proxy — HBM/AI accelerator packaging tight",
  },
  {
    ticker: "COHR", name: "Coherent",
    category: "Optical",
    latestQtr: "1Q26 datacenter optical rev +45% YoY",
    signal: "Inference workload depth proxy — supports HBM4E/HBM5 upside",
  },
];

// ----- Consensus drift -----------------------------------------------------

export interface ConsensusDrift {
  date: string; // ISO month
  ticker: "MU" | "SK_Hynix";
  fy26Eps: number;
  fy27Eps?: number;
  fy30Eps?: number;
  notes?: string;
}

// Sparse — fill in monthly. Pre-populated with a few data points to seed.
export const CONSENSUS_DRIFT: ConsensusDrift[] = [
  { date: "2026-01", ticker: "MU", fy26Eps: 41.0, notes: "Pre-Davidson initiation" },
  { date: "2026-02", ticker: "MU", fy26Eps: 45.5 },
  { date: "2026-03", ticker: "MU", fy26Eps: 50.2, notes: "Post-2Q print" },
  { date: "2026-04", ticker: "MU", fy26Eps: 58.4, notes: "Davidson + Melius initiations + ramp" },
  { date: "2026-01", ticker: "SK_Hynix", fy26Eps: 65000 },
  { date: "2026-02", ticker: "SK_Hynix", fy26Eps: 72000 },
  { date: "2026-03", ticker: "SK_Hynix", fy26Eps: 78000 },
  { date: "2026-04", ticker: "SK_Hynix", fy26Eps: 85000, notes: "1Q26 beat KRW19.17T OP" },
];
