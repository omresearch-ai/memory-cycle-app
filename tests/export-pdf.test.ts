// Phase E.4 — PDF export verification.
//
// Generates a PDF for each scenario, writes to /tmp, then verifies basic
// shape (page count, byte size, %PDF magic header). Content verification
// is shallower than XLSX because PDF content extraction is heavy; we
// instead inspect the PDF's internal text streams via a regex on the raw
// bytes (jspdf writes string literals visibly).

import { describe, it, expect } from "vitest";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import fs from "node:fs/promises";
import { buildPdf } from "@/lib/export-pdf";
import type { ScenarioId } from "@/lib/types";

const DEFAULT_OVERRIDES = {
  aspMultiplierByProduct: {
    DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1,
  },
  muHbmMixMultiplier: 1,
  hbmAspHaircut: 1,
  dramAspHaircut: 1,
  gmCompression: 0,
  fy27HbmUnitsUplift: 1,
};

async function generate(scenario: ScenarioId): Promise<{
  bytes: Uint8Array;
  pages: number;
}> {
  const doc = await buildPdf(scenario, DEFAULT_OVERRIDES, jsPDF, autoTable);
  const buf = doc.output("arraybuffer");
  const bytes = new Uint8Array(buf);
  const pages = doc.getNumberOfPages();
  return { bytes, pages };
}

describe("PDF export — file structure", () => {
  it("starts with %PDF magic header and ends with %%EOF", async () => {
    const { bytes } = await generate("davidson-bull");
    const head = new TextDecoder().decode(bytes.slice(0, 5));
    expect(head).toBe("%PDF-");
    const tail = new TextDecoder().decode(bytes.slice(-32));
    expect(tail).toContain("%%EOF");
  });

  it("4-5 pages (Phase N1 may add a page when scenarios > 5)", async () => {
    const { pages } = await generate("base-consensus");
    expect(pages).toBeGreaterThanOrEqual(4);
    expect(pages).toBeLessThanOrEqual(5);
  });

  it(">10 KB but <500 KB (sanity check on size)", async () => {
    const { bytes } = await generate("davidson-bull");
    expect(bytes.byteLength).toBeGreaterThan(10_000);
    expect(bytes.byteLength).toBeLessThan(500_000);
  });
});

describe("PDF export — file system smoke", () => {
  it("writes /tmp/memory-export-bull.pdf", async () => {
    const { bytes } = await generate("davidson-bull");
    await fs.writeFile("/tmp/memory-export-bull.pdf", bytes);
    const stat = await fs.stat("/tmp/memory-export-bull.pdf");
    expect(stat.size).toBe(bytes.byteLength);
  });

  it("writes one PDF per scenario", async () => {
    const scenarios: ScenarioId[] = [
      "davidson-bull",
      "base-consensus",
      "bear-samsung-flood",
      "bear-china-overcap",
      "bear-ai-capex-pause",
    ];
    for (const s of scenarios) {
      const { bytes } = await generate(s);
      await fs.writeFile(`/tmp/memory-export-${s}.pdf`, bytes);
      const stat = await fs.stat(`/tmp/memory-export-${s}.pdf`);
      expect(stat.size).toBeGreaterThan(10_000);
    }
  });
});

describe("PDF export — content sanity (text extraction)", () => {
  it("contains 'Memory Cycle Model' title", async () => {
    const { bytes } = await generate("davidson-bull");
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toContain("Memory Cycle Model");
  });

  it("contains active scenario display name", async () => {
    const { bytes } = await generate("bear-china-overcap");
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toContain("Bear-B: China Overcapacity");
  });

  it("contains all five scenarios on the head-to-head page", async () => {
    const { bytes } = await generate("base-consensus");
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toContain("Davidson Bull");
    expect(text).toContain("Calibrated Base");
    expect(text).toContain("Bear-A: Samsung HBM4 Flood");
    expect(text).toContain("Bear-B: China Overcapacity");
    expect(text).toContain("Bear-C: AI Capex Pause");
  });

  it("contains MU PT framework labels", async () => {
    const { bytes } = await generate("davidson-bull");
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toMatch(/MU PT.{0,5}Davidson/);
    expect(text).toMatch(/MU PT.{0,5}Melius/);
    expect(text).toMatch(/MU PT.{0,5}HSBC/);
  });

  it("contains Sensitivity grid headers", async () => {
    const { bytes } = await generate("base-consensus");
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toContain("HBM ASP");
    expect(text).toContain("MU mix");
  });
});
