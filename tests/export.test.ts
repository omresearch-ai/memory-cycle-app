// Phase E.3 — XLSX export verification.
//
// Builds a workbook for each scenario, opens it back via exceljs, and
// verifies sheet structure + cell values match what the live model produces.

import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import { buildWorkbook } from "@/lib/export";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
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

async function roundtrip(active: ScenarioId): Promise<ExcelJS.Workbook> {
  const wb = await buildWorkbook(active, DEFAULT_OVERRIDES, ExcelJS);
  // Round-trip via buffer to catch any serialization-only issues.
  const buf = await wb.xlsx.writeBuffer();
  const wb2 = new ExcelJS.Workbook();
  await wb2.xlsx.load(buf as ArrayBuffer);
  return wb2;
}

describe("XLSX export — file system smoke", () => {
  it("writes /tmp/memory-export-bull.xlsx with full content", async () => {
    const fs = await import("node:fs/promises");
    const wb = await buildWorkbook("davidson-bull", DEFAULT_OVERRIDES, ExcelJS);
    const buf = await wb.xlsx.writeBuffer();
    await fs.writeFile("/tmp/memory-export-bull.xlsx", new Uint8Array(buf as ArrayBuffer));
    const stat = await fs.stat("/tmp/memory-export-bull.xlsx");
    expect(stat.size).toBeGreaterThan(10_000); // a real xlsx is >10KB
  });
});

describe("XLSX export — sheet structure", () => {
  it("Davidson Bull workbook has 4 fixed sheets + 5 scenario sheets", async () => {
    const wb = await roundtrip("davidson-bull");
    const names = wb.worksheets.map((w) => w.name);
    expect(names).toContain("Summary");
    expect(names).toContain("PnL_MU_SKHynix");
    expect(names).toContain("Sensitivity");
    expect(names).toContain("Inputs");
    // Phase N: 12 scenario sheets prefixed S_ (added workbook-defaults + pe-de-rate).
    const scenarioSheets = names.filter((n) => n.startsWith("S_"));
    expect(scenarioSheets.length).toBe(12);
  });
});

describe("XLSX export — Summary sheet KPI cells", () => {
  it("active scenario name in Summary cell B2 (first KPI row)", async () => {
    const wb = await roundtrip("davidson-bull");
    const ws = wb.getWorksheet("Summary")!;
    // Row 1 is header, row 2 is "Active scenario" KPI.
    expect(String(ws.getCell("A2").value)).toBe("Active scenario");
    expect(String(ws.getCell("B2").value)).toContain("Davidson Bull");
  });

  it("Summary sheet has at least 6 KPI cards", async () => {
    const wb = await roundtrip("base-consensus");
    const ws = wb.getWorksheet("Summary")!;
    let kpiRows = 0;
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return; // header
      const v = row.getCell(1).value;
      if (v && String(v).trim().length > 0) kpiRows++;
    });
    expect(kpiRows).toBeGreaterThanOrEqual(6);
  });

  it("MU Davidson PT cell matches live model output", async () => {
    const wb = await roundtrip("base-consensus");
    const ws = wb.getWorksheet("Summary")!;
    const live = runModel(buildInputs("base-consensus", DEFAULT_OVERRIDES));
    const muD = live.valuation.byTicker.MU?.results.find(
      (r) => r.framework === "davidson_PE_FY30",
    );
    // Row labelled "MU PT — Davidson FY30 (10×/1.331)"
    let found: string | null = null;
    ws.eachRow((row) => {
      const k = String(row.getCell(1).value ?? "");
      if (k.startsWith("MU PT — Davidson")) {
        found = String(row.getCell(2).value);
      }
    });
    expect(found).toBeTruthy();
    expect(found).toBe(`$${muD!.pt.toFixed(0)}`);
  });
});

describe("XLSX export — PnL sheet FY26-35 cascade", () => {
  it("PnL_MU_SKHynix has 10 data rows (FY26..FY35)", async () => {
    const wb = await roundtrip("base-consensus");
    const ws = wb.getWorksheet("PnL_MU_SKHynix")!;
    const dataRows: number[] = [];
    ws.eachRow({ includeEmpty: false }, (row, idx) => {
      if (idx === 1) return;
      const yr = Number(row.getCell(1).value);
      if (yr >= 2026 && yr <= 2035) dataRows.push(yr);
    });
    expect(dataRows).toHaveLength(10);
    expect(dataRows[0]).toBe(2026);
    expect(dataRows[9]).toBe(2035);
  });

  it("MU and SK Hynix columns side-by-side (15+ columns)", async () => {
    const wb = await roundtrip("base-consensus");
    const ws = wb.getWorksheet("PnL_MU_SKHynix")!;
    expect(ws.columnCount).toBeGreaterThanOrEqual(15);
  });

  it("MU FY30 EPS cell matches live model", async () => {
    const wb = await roundtrip("base-consensus");
    const ws = wb.getWorksheet("PnL_MU_SKHynix")!;
    const live = runModel(buildInputs("base-consensus", DEFAULT_OVERRIDES));
    // Find FY30 row, col 8 = MU EPS
    let muEps: number | null = null;
    ws.eachRow((row) => {
      if (Number(row.getCell(1).value) === 2030) {
        muEps = Number(row.getCell(8).value);
      }
    });
    expect(muEps).toBeCloseTo(live.pnl.perMaker.Micron.eps[2030], 1);
  });
});

describe("XLSX export — Sensitivity sheet", () => {
  it("contains 6 ASP rows × 5 share columns of PT values", async () => {
    const wb = await roundtrip("base-consensus");
    const ws = wb.getWorksheet("Sensitivity")!;
    let dataRows = 0;
    ws.eachRow((row, idx) => {
      const v = row.getCell(1).value;
      if (typeof v === "string" && v.endsWith("x") && v[0].match(/[0-9]/)) {
        dataRows++;
        // 5 share columns + label = 6 total cells with content
        for (let c = 2; c <= 6; c++) {
          expect(typeof row.getCell(c).value).toBe("number");
        }
      }
    });
    expect(dataRows).toBe(6);
  });
});

describe("XLSX export — Inputs sheet", () => {
  it("ASP_Path effective values written for every product × year", async () => {
    const wb = await roundtrip("base-consensus");
    const ws = wb.getWorksheet("Inputs")!;
    // 7 products × 10 years = 70 ASP rows. Side-rail rows + headers add ~10.
    let aspRows = 0;
    ws.eachRow((row) => {
      const k = String(row.getCell(2).value ?? "");
      if (k.match(/^[A-Z][A-Za-z0-9_]+ \/ \d{4}$/)) aspRows++;
    });
    expect(aspRows).toBe(7 * 10);
  });

  it("side-rail overrides included when active", async () => {
    const stressedOverrides = {
      ...DEFAULT_OVERRIDES,
      hbmAspHaircut: 0.7,
      gmCompression: -0.10,
    };
    const wb = await buildWorkbook(
      "base-consensus",
      stressedOverrides,
      ExcelJS,
    );
    const buf = await wb.xlsx.writeBuffer();
    const wb2 = new ExcelJS.Workbook();
    await wb2.xlsx.load(buf as ArrayBuffer);
    const ws = wb2.getWorksheet("Inputs")!;
    let foundHbm = false;
    let foundGm = false;
    ws.eachRow((row) => {
      const k = String(row.getCell(2).value ?? "");
      const v = String(row.getCell(3).value ?? "");
      if (k === "HBM ASP haircut" && v === "30%") foundHbm = true;
      if (k === "GM compression" && v === "10pp") foundGm = true;
    });
    expect(foundHbm).toBe(true);
    expect(foundGm).toBe(true);
  });
});

describe("XLSX export — per-scenario sheets reflect each scenario's PT", () => {
  it("S_davidson_bull and S_bear_china_overcap have different MU Davidson PT", async () => {
    const wb = await roundtrip("base-consensus");
    function getDavidsonPT(sheetName: string): number | null {
      const ws = wb.getWorksheet(sheetName);
      if (!ws) return null;
      let pt: number | null = null;
      ws.eachRow((row) => {
        if (
          String(row.getCell(1).value) === "MU" &&
          String(row.getCell(2).value) === "davidson_PE_FY30"
        ) {
          const s = String(row.getCell(3).value); // e.g. "$1330"
          pt = Number(s.replace(/[^0-9.]/g, ""));
        }
      });
      return pt;
    }
    const bull = getDavidsonPT("S_davidson_bull");
    const bearB = getDavidsonPT("S_bear_china_overcap");
    expect(bull).toBeGreaterThan(900);
    expect(bearB).toBeLessThan(bull!);
  });
});
