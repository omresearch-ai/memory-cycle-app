// Phase H — Monte Carlo simulator. Pure compute that runs in main thread or
// web worker. 10k sims target; we sample input distributions and compute MU
// + SK Hynix PTs across scenarios.
//
// Distributions: normal (Box-Muller), triangular, uniform.

import { runModel } from "@/lib/model";
import { buildInputs, type UIOverrides } from "@/lib/store";
import { CURRENT_PRICES } from "@/data/constants";

// ----- RNG with optional seed --------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(rng: () => number, mu: number, sigma: number): number {
  // Box-Muller
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mu + sigma * z;
}

function triangular(
  rng: () => number,
  min: number,
  mode: number,
  max: number,
): number {
  const u = rng();
  const c = (mode - min) / (max - min);
  if (u < c) return min + Math.sqrt(u * (max - min) * (mode - min));
  return max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}

// ----- Distributions config ------------------------------------------------

export interface MCDist {
  type: "normal" | "triangular" | "uniform";
  mu?: number;
  sigma?: number;
  min?: number;
  mode?: number;
  max?: number;
}

export const DEFAULT_DISTRIBUTIONS = {
  hbmAspMult: { type: "normal", mu: 1.0, sigma: 0.15 } as MCDist,
  dramAspMult: { type: "normal", mu: 1.0, sigma: 0.20 } as MCDist,
  nandAspMult: { type: "normal", mu: 1.0, sigma: 0.18 } as MCDist,
  hbmShareMult: {
    type: "triangular",
    min: 0.7, mode: 1.0, max: 1.35,
  } as MCDist,
  davidsonPE: { type: "triangular", min: 0.6, mode: 1.0, max: 1.4 } as MCDist,
  gmDelta: { type: "normal", mu: 0, sigma: 0.08 } as MCDist,
  fy27HbmUnits: { type: "triangular", min: 0.65, mode: 1.0, max: 1.45 } as MCDist,
};

function sample(dist: MCDist, rng: () => number): number {
  switch (dist.type) {
    case "normal":
      return normal(rng, dist.mu ?? 0, dist.sigma ?? 1);
    case "triangular":
      return triangular(rng, dist.min ?? 0, dist.mode ?? 0, dist.max ?? 1);
    case "uniform":
      return (dist.min ?? 0) + rng() * ((dist.max ?? 1) - (dist.min ?? 0));
  }
}

// ----- Simulator -----------------------------------------------------------

export interface MCResult {
  iterations: number;
  muPTs: Float64Array;
  skPTs: Float64Array;
  stats: {
    mu: { mean: number; p5: number; p25: number; p50: number; p75: number; p95: number };
    sk: { mean: number; p5: number; p25: number; p50: number; p75: number; p95: number };
    correlation: number;
    probMuOver500: number;
    probMuOver1000: number;
    probMuOverCurrent: number; // P(MU PT > current spot price)
  };
}

export interface MCConfig {
  iterations: number;
  seed?: number;
  distributions?: typeof DEFAULT_DISTRIBUTIONS;
}

export function runMonteCarlo(cfg: MCConfig): MCResult {
  const N = cfg.iterations;
  const rng = mulberry32(cfg.seed ?? Date.now() & 0xffffffff);
  const dists = cfg.distributions ?? DEFAULT_DISTRIBUTIONS;

  const muPTs = new Float64Array(N);
  const skPTs = new Float64Array(N);

  for (let i = 0; i < N; i++) {
    const overrides: UIOverrides = {
      aspMultiplierByProduct: {
        DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1,
      },
      muHbmMixMultiplier: sample(dists.hbmShareMult, rng),
      hbmAspHaircut: sample(dists.hbmAspMult, rng),
      dramAspHaircut: sample(dists.dramAspMult, rng),
      gmCompression: sample(dists.gmDelta, rng),
      fy27HbmUnitsUplift: sample(dists.fy27HbmUnits, rng),
      peCompression: {
        davidson: sample(dists.davidsonPE, rng),
        melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1,
      },
    };
    // NAND ASP via per-product multiplier.
    overrides.aspMultiplierByProduct.NAND = sample(dists.nandAspMult, rng);

    const out = runModel(buildInputs("base-consensus", overrides));
    const mu = out.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    );
    const sk = out.valuation.byTicker.SK_Hynix?.results.find(
      (r) => r.framework === "ubs_PB_NTM",
    );
    muPTs[i] = mu?.pt ?? 0;
    skPTs[i] = sk?.pt ?? 0;
  }

  // Stats
  function pct(arr: Float64Array, p: number): number {
    const sorted = Array.from(arr).sort((a, b) => a - b);
    const idx = Math.floor(p * (sorted.length - 1));
    return sorted[idx];
  }
  function mean(arr: Float64Array): number {
    let s = 0;
    for (const v of arr) s += v;
    return s / arr.length;
  }
  function corr(a: Float64Array, b: Float64Array): number {
    const ma = mean(a), mb = mean(b);
    let num = 0, da = 0, db = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i] - ma, y = b[i] - mb;
      num += x * y; da += x * x; db += y * y;
    }
    return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
  }

  const muMean = mean(muPTs);
  const skMean = mean(skPTs);
  const probMuOver500 = Array.from(muPTs).filter((v) => v > 500).length / N;
  const probMuOver1000 = Array.from(muPTs).filter((v) => v > 1000).length / N;
  const probMuOverCurrent = Array.from(muPTs).filter((v) => v > CURRENT_PRICES.MU_USD).length / N;

  return {
    iterations: N,
    muPTs,
    skPTs,
    stats: {
      mu: {
        mean: muMean,
        p5: pct(muPTs, 0.05),
        p25: pct(muPTs, 0.25),
        p50: pct(muPTs, 0.50),
        p75: pct(muPTs, 0.75),
        p95: pct(muPTs, 0.95),
      },
      sk: {
        mean: skMean,
        p5: pct(skPTs, 0.05),
        p25: pct(skPTs, 0.25),
        p50: pct(skPTs, 0.50),
        p75: pct(skPTs, 0.75),
        p95: pct(skPTs, 0.95),
      },
      correlation: corr(muPTs, skPTs),
      probMuOver500,
      probMuOver1000,
      probMuOverCurrent,
    },
  };
}

// ----- Stress tests --------------------------------------------------------

export interface StressTest {
  id: string;
  label: string;
  thesis: string;
  apply: (o: UIOverrides) => UIOverrides;
}

export const STRESS_TESTS: StressTest[] = [
  {
    id: "nvda-rubin-cut",
    label: "NVDA cuts Rubin volume 30%",
    thesis: "HBM units -25% FY27-28 → softer ASP (-5%) and Bernstein PE -10%",
    apply: (o) => ({
      ...o,
      fy27HbmUnitsUplift: 0.75,
      hbmAspHaircut: 0.95,
      peCompression: { ...o.peCompression!, bernstein: 0.90 },
    }),
  },
  {
    id: "samsung-nvda-win",
    label: "Samsung wins major HBM4 customer (NVDA)",
    thesis: "Samsung HBM share +12pp, SK -8pp, MU -4pp",
    apply: (o) => ({ ...o, muHbmMixMultiplier: 0.80 }),
  },
  {
    id: "cxmt-hbm",
    label: "CXMT announces HBM4 product",
    thesis: "HBM ASP -15% on credibility risk to LTAs",
    apply: (o) => ({ ...o, hbmAspHaircut: 0.85 }),
  },
  {
    id: "tsmc-cowos-cut",
    label: "TSMC CoWoS allocation cut 20%",
    thesis: "Industry HBM units -15% FY27-28",
    apply: (o) => ({ ...o, fy27HbmUnitsUplift: 0.85 }),
  },
  {
    id: "nand-inventory-build",
    label: "NAND inventory builds 4 weeks",
    thesis: "NAND ASP -25% FY26-27 (commodity collapse)",
    apply: (o) => ({
      ...o,
      aspMultiplierByProduct: { ...o.aspMultiplierByProduct, NAND: 0.75 },
    }),
  },
  {
    id: "inference-mix-shift",
    label: "AI workload shifts inference-heavy",
    thesis: "G3.5 NAND +30%, HBM units -10%",
    apply: (o) => ({
      ...o,
      fy27HbmUnitsUplift: 0.90,
      aspMultiplierByProduct: { ...o.aspMultiplierByProduct, NAND: 1.15 },
    }),
  },
  {
    id: "yongin-fab-delay",
    label: "Yong-in Fab 1 Phase 1 delays 12 months",
    thesis: "SK Hynix HBM supply -15% FY27-28 → tighter market, ASP +10%",
    apply: (o) => ({ ...o, hbmAspHaircut: 1.10 }),
  },
  {
    id: "apple-in-house",
    label: "Apple shifts to in-house DRAM",
    thesis: "Mobile DRAM -10% MU/SK exposure",
    apply: (o) => ({ ...o, dramAspHaircut: 0.95 }),
  },
];
