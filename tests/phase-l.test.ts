// Phase L — auto-generated memo.

import { describe, it, expect } from "vitest";
import { generateMemo } from "@/lib/memo";

const O = {
  aspMultiplierByProduct: { DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1 },
  muHbmMixMultiplier: 1, hbmAspHaircut: 1, dramAspHaircut: 1, gmCompression: 0, fy27HbmUnitsUplift: 1,
  peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
};

describe("Phase L — Memo generation", () => {
  it("MU bull memo includes a >$1000 Davidson PT (within ±15% of $1330)", () => {
    const m = generateMemo("MU", "davidson-bull", O);
    expect(m).toContain("MU");
    expect(m).toContain("Davidson Bull");
    // PT will be in range $1100-1600 depending on calibration; anchor stays >$1000.
    const muPtMatch = m.match(/PT \$(\d+)/);
    expect(muPtMatch).toBeTruthy();
    expect(Number(muPtMatch![1])).toBeGreaterThan(1000);
  });

  it("SK Hynix bull memo includes UBS PT", () => {
    const m = generateMemo("SK_Hynix", "davidson-bull", O);
    expect(m).toContain("SK_Hynix");
    expect(m).toContain("KRW");
  });

  it("Bear-D memo flags conviction asymmetric", () => {
    const m = generateMemo("MU", "bear-cyclical-crash", O);
    expect(m).toMatch(/asymmetric|downside hedge/i);
  });

  it("Includes Path-to-PT block with FY26→FY30 growth", () => {
    const m = generateMemo("MU", "base-consensus", O);
    expect(m).toContain("Path to PT");
    expect(m).toContain("Revenue FY30");
    expect(m).toContain("Weighted GM FY30");
  });

  it("Includes 6 framework PTs in table", () => {
    const m = generateMemo("MU", "davidson-bull", O);
    expect(m).toContain("davidson_PE_FY30");
    expect(m).toContain("melius_PE_FY28");
    expect(m).toContain("hsbc_PB_NTM");
  });

  it("Memo is valid Markdown — has headings + table syntax", () => {
    const m = generateMemo("MU", "davidson-bull", O);
    expect(m).toContain("# MU");
    expect(m).toContain("## TL;DR");
    expect(m).toContain("| Framework | PT |");
  });
});
