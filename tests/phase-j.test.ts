// Phase J — earnings tracker + reality check.

import { describe, it, expect } from "vitest";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { EARNINGS_PRINTS, realityCheck, detectSurprise } from "@/lib/earnings";

const O = {
  aspMultiplierByProduct: { DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1 },
  muHbmMixMultiplier: 1, hbmAspHaircut: 1, dramAspHaircut: 1, gmCompression: 0, fy27HbmUnitsUplift: 1,
  peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
};

describe("Phase J — Earnings Tracker", () => {
  it("at least 3 prints pre-populated (SK 1Q26, MU 2Q FY26, Samsung 1Q26)", () => {
    expect(EARNINGS_PRINTS.length).toBeGreaterThanOrEqual(3);
    const tickers = EARNINGS_PRINTS.map((p) => p.ticker);
    expect(tickers).toContain("SK_Hynix");
    expect(tickers).toContain("MU");
    expect(tickers).toContain("Samsung");
  });

  it("SK Hynix 1Q26 OP captured at KRW19,170B", () => {
    const sk = EARNINGS_PRINTS.find(
      (p) => p.ticker === "SK_Hynix" && p.quarter === "1Q26",
    )!;
    expect(sk.op?.value).toBe(19170);
    expect(sk.op?.currency).toBe("KRW_B");
  });

  it("MU 2Q FY26 EPS at $12.20", () => {
    const mu = EARNINGS_PRINTS.find(
      (p) => p.ticker === "MU" && p.quarter === "2Q FY26",
    )!;
    expect(mu.eps?.value).toBe(12.20);
  });
});

describe("Phase J — Reality Check", () => {
  it("returns 6 reality-check rows", () => {
    const out = runModel(buildInputs("base-consensus", O));
    const rows = realityCheck(out);
    expect(rows.length).toBe(6);
  });

  it("each row has model+reality+delta+band", () => {
    const out = runModel(buildInputs("base-consensus", O));
    const rows = realityCheck(out);
    for (const r of rows) {
      expect(r.metric).toBeTruthy();
      expect(typeof r.deltaPct).toBe("number");
      expect(["green", "yellow", "red"]).toContain(r.band);
    }
  });

  it("SK Hynix HBM share row lands within ±15pp of UBS 51% under workbook defaults", () => {
    // Phase N1 calibrated base applies SK Hynix HBM yield haircut so the
    // share shifts to 46.6%. Under workbook-defaults (raw passthrough) the
    // original calibration of 52.2% holds.
    const out = runModel(buildInputs("workbook-defaults", O));
    const rows = realityCheck(out);
    const skShareRow = rows.find((r) => r.metric === "SK Hynix HBM bit share FY26")!;
    expect(skShareRow.band).toBe("green");
  });
});

describe("Phase J — Surprise detection", () => {
  it("returns null when delta < 10%", () => {
    expect(detectSurprise("MU", "2Q FY26", "rev", 100, 105)).toBeNull();
    expect(detectSurprise("MU", "2Q FY26", "rev", 100, 95)).toBeNull();
  });

  it("flags minor surprise at 10-20% delta", () => {
    const s = detectSurprise("MU", "2Q FY26", "rev", 100, 115);
    expect(s).not.toBeNull();
    expect(s!.severity).toBe("minor");
  });

  it("flags major surprise at >20% delta", () => {
    const s = detectSurprise("MU", "2Q FY26", "rev", 100, 130);
    expect(s).not.toBeNull();
    expect(s!.severity).toBe("major");
  });
});
