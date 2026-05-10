// Phase C smoke check using the actual TS model via tsx-shim isn't set up,
// so we'll register a small jit pipeline: import the compiled JS via Node's
// loader hooks — easiest to just spawn a Node-via-Vitest test via vitest run
// is heavier than a smoke. Instead, we import the JS-compatible bits
// directly from data/defaults.ts (it's plain JSON-like) and apply a tiny
// inline P&L calculator that mirrors lib/model/pnl.ts.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultsPath = path.join(__dirname, "..", "data", "defaults.ts");
const raw = await fs.readFile(defaultsPath, "utf8");
// Strip TS wrapper to get JSON.
const body = raw.replace(/^[\s\S]*?DEFAULT_INPUTS:\s*ModelInputs\s*=\s*/, "")
                .replace(/;\s*$/, "");
const D = JSON.parse(body);

const YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];
const PRODUCTS = ["DRAM_ex_HBM","HBM3","HBM3E","HBM4","HBM4E","HBM5","NAND"];
const HBM_GENS = ["HBM3","HBM3E","HBM4","HBM4E","HBM5"];
const MAKERS = ["Samsung","SK_Hynix","Micron","CXMT","YMTC","Kioxia_Sandisk","Others"];
const FAMILIES = { DRAM_ex_HBM: "DRAM_ex_HBM", NAND: "NAND" };
const familyOf = (p) => p === "DRAM_ex_HBM" ? "DRAM_ex_HBM" : p === "NAND" ? "NAND" : "HBM";

// Re-implement supply (matches lib/model/supply.ts).
function supplyOf(scope) {
  const out = {};
  const ind = {};
  const EUV_PER_GW = 3.5, W_PER_GW = 233_600;
  for (const p of PRODUCTS) ind[p] = Object.fromEntries(YEARS.map(y => [y, 0]));
  for (const m of MAKERS) {
    out[m] = {};
    for (const p of PRODUCTS) out[m][p] = {};
    for (const y of YEARS) {
      const wafers = (scope.supply.euvInventory[m][y] / EUV_PER_GW) * W_PER_GW;
      const mix = scope.supply.waferMix[m][y];
      const yld = scope.supply.yields[m][y];
      const gen = scope.supply.hbmGenMix[m][y];
      for (const p of PRODUCTS) {
        const fam = familyOf(p);
        const fs = mix[fam];
        const gs = fam === "HBM" ? gen[p] : 1;
        const w = wafers * fs * gs;
        const v = w * scope.supply.bitsPerWafer[fam][y] * yld[fam];
        out[m][p][y] = v;
        ind[p][y] += v;
      }
    }
  }
  return { perMaker: out, industry: ind };
}

function applyScenario(scenario, inp) {
  const dup = JSON.parse(JSON.stringify(inp));
  if (scenario === "davidson-bull") {
    const m = { DRAM_ex_HBM: 1.85, HBM3: 1.10, HBM3E: 1.10, HBM4: 1.20, HBM4E: 1.30, HBM5: 1.30, NAND: 1.50 };
    for (const p of PRODUCTS) {
      for (const y of YEARS) dup.pnl.aspPath[p][y] *= m[p];
    }
    for (const f of ["HBM","DRAM_ex_HBM","NAND"]) {
      dup.pnl.gmByFamily[f].base = dup.pnl.gmByFamily[f].peak;
    }
  } else if (scenario === "cyclical-bear") {
    const m = { DRAM_ex_HBM: 0.65, HBM3: 0.70, HBM3E: 0.70, HBM4: 0.70, HBM4E: 0.70, HBM5: 0.70, NAND: 0.65 };
    for (const p of PRODUCTS) {
      for (const y of YEARS) dup.pnl.aspPath[p][y] *= m[p];
    }
    for (const f of ["HBM","DRAM_ex_HBM","NAND"]) {
      dup.pnl.gmByFamily[f].base = dup.pnl.gmByFamily[f].sustained;
    }
  }
  return dup;
}

function pnlFor(scope, supply) {
  const fx = scope.pnl.fx.krwPerUsd;
  const out = {};
  for (const m of MAKERS) {
    const s = scope.pnl.perMaker[m];
    const fxToNative = s.currency === "KRW" ? fx : 1;
    out[m] = { rev: {}, gp: {}, gm: {}, op: {}, ni: {}, eps: {}, bvps: {} };
    let bvps = s.initialBVPS;
    for (const y of YEARS) {
      let rev = 0, gp = 0;
      for (const p of PRODUCTS) {
        const bits = supply.perMaker[m][p][y];
        const asp = scope.pnl.aspPath[p][y];
        const r = bits * asp * fxToNative / 1e6;
        rev += r;
        gp += r * scope.pnl.gmByFamily[familyOf(p)].base;
      }
      out[m].rev[y] = rev;
      out[m].gp[y] = gp;
      out[m].gm[y] = rev > 0 ? gp/rev : 0;
      const op = gp - rev * s.opexPct;
      const ni = op * (1 - s.taxRate);
      out[m].op[y] = op;
      out[m].ni[y] = ni;
      out[m].eps[y] = ni / s.shares[y];
      bvps += out[m].eps[y];
      out[m].bvps[y] = bvps;
    }
  }
  return out;
}

function ptForMU(pnl) {
  const block = pnl.Micron;
  const davidson = 10 * block.eps[2030] / 1.331;
  const melius = 6.5 * block.eps[2028];
  const hsbc = 3.0 * (block.bvps[2027] + block.bvps[2028]) / 2;
  return { davidson, melius, hsbc };
}

function ptForSK(pnl, fx) {
  const block = pnl.SK_Hynix;
  const ubs = 3.14 * block.bvps[2026];
  const bernstein = 14 * block.eps[2026];
  const bottomsup = 12 * block.eps[2027];
  return { ubs, bernstein, bottomsup, ubs_USD: ubs/fx, bernstein_USD: bernstein/fx, bottomsup_USD: bottomsup/fx };
}

console.log("=== Scenarios ===\n");
for (const sc of ["davidson-bull","base-consensus","cyclical-bear"]) {
  const scope = applyScenario(sc, D);
  const supply = supplyOf(scope);
  const pnl = pnlFor(scope, supply);
  const muPT = ptForMU(pnl);
  const skPT = ptForSK(pnl, scope.pnl.fx.krwPerUsd);
  console.log(`--- ${sc} ---`);
  console.log(`MU FY26 rev:  $${(pnl.Micron.rev[2026]/1000).toFixed(1)}B`);
  console.log(`MU FY30 rev:  $${(pnl.Micron.rev[2030]/1000).toFixed(1)}B  (Davidson bull anchor $393B)`);
  console.log(`MU FY30 EPS:  $${pnl.Micron.eps[2030].toFixed(2)}  (Davidson FY30 EPS $139)`);
  console.log(`MU FY30 GM:   ${(pnl.Micron.gm[2030]*100).toFixed(1)}%`);
  console.log(`MU PT — Davidson: $${muPT.davidson.toFixed(0)} | Melius: $${muPT.melius.toFixed(0)} | HSBC: $${muPT.hsbc.toFixed(0)}`);
  console.log(`SKHy FY26 OP: KRW${(pnl.SK_Hynix.op[2026]/1000).toFixed(0)}B  (1Q26 OP×4 ≈ KRW77,000B)`);
  console.log(`SKHy FY26 EPS:KRW${pnl.SK_Hynix.eps[2026].toFixed(0)}`);
  console.log(`SKHy PT — UBS: KRW${(skPT.ubs/1000).toFixed(0)}k ($${skPT.ubs_USD.toFixed(0)}) | Bernstein: KRW${(skPT.bernstein/1000).toFixed(0)}k | BU: KRW${(skPT.bottomsup/1000).toFixed(0)}k`);
  console.log();
}
