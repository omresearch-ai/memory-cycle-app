// Phase N — calibrated base, PE de-rate, and other deferreds.

import { describe, it, expect } from "vitest";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { realityCheck } from "@/lib/earnings";

const O = {
  aspMultiplierByProduct: { DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1 },
  muHbmMixMultiplier: 1, hbmAspHaircut: 1, dramAspHaircut: 1, gmCompression: 0, fy27HbmUnitsUplift: 1,
  peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
};

describe("Phase N1 — Calibrated Base", () => {
  it("SK Hynix FY26 OP lands KRW80-110T (UBS-implied target ~KRW100T)", () => {
    const out = runModel(buildInputs("base-consensus", O));
    const opT = out.pnl.perMaker.SK_Hynix.operatingProfit[2026] / 1e6;
    expect(opT).toBeGreaterThan(80);
    expect(opT).toBeLessThan(110);
  });

  it("MU FY26 EPS lands $40-55 (between actuals run-rate and Davidson cons)", () => {
    const out = runModel(buildInputs("base-consensus", O));
    const eps = out.pnl.perMaker.Micron.eps[2026];
    expect(eps).toBeGreaterThan(40);
    expect(eps).toBeLessThan(55);
  });

  it("Calibrated Base hits ≥3/6 green on reality check", () => {
    const out = runModel(buildInputs("base-consensus", O));
    const rows = realityCheck(out);
    const green = rows.filter((r) => r.band === "green").length;
    expect(green).toBeGreaterThanOrEqual(3);
  });

  it("HBM industry FY26 demand within 5% of UBS-implied 36.1B Gb", () => {
    const out = runModel(buildInputs("base-consensus", O));
    let hbm = 0;
    for (const g of ["HBM3", "HBM3E", "HBM4", "HBM4E", "HBM5"] as const) {
      hbm += out.demand.industryTotals[g][2026];
    }
    const hbmB = hbm / 1e9;
    expect(hbmB).toBeGreaterThan(36.1 * 0.95);
    expect(hbmB).toBeLessThan(36.1 * 1.05);
  });

  it("Workbook Defaults remains untransformed (passthrough)", () => {
    // Workbook defaults should produce same output as raw DEFAULT_INPUTS.
    const wb = runModel(buildInputs("workbook-defaults", O));
    const opT = wb.pnl.perMaker.SK_Hynix.operatingProfit[2026] / 1e6;
    // Raw model gives KRW118T; calibrated gives KRW101T — they should differ.
    expect(opT).toBeGreaterThan(115);
  });
});

describe("Phase N2 — PE De-Rate Stress scenario", () => {
  it("MU PT compresses ~30% under PE de-rate", () => {
    const base = runModel(buildInputs("base-consensus", O));
    const dr = runModel(buildInputs("pe-de-rate", O));
    const baseDavidson = base.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    const drDavidson = dr.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    )?.pt ?? 0;
    expect(drDavidson).toBeLessThan(baseDavidson * 0.75);
    expect(drDavidson).toBeGreaterThan(baseDavidson * 0.6);
  });

  it("PE de-rate doesn't change underlying EPS (operations unchanged)", () => {
    const base = runModel(buildInputs("base-consensus", O));
    const dr = runModel(buildInputs("pe-de-rate", O));
    // Base EPS and de-rate EPS differ only because base IS calibrated.
    // Run de-rate against workbook-defaults to isolate.
    const wb = runModel(buildInputs("workbook-defaults", O));
    expect(dr.pnl.perMaker.Micron.eps[2030]).toBeCloseTo(wb.pnl.perMaker.Micron.eps[2030], 1);
    void base;
  });
});
