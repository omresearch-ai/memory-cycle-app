// Phase M — production polish: docs exist, README structure, .env.example.

import { describe, it, expect } from "vitest";
import fs from "node:fs";

describe("Phase M — Documentation", () => {
  it("README.md exists and includes setup + tabs sections", () => {
    const readme = fs.readFileSync("README.md", "utf-8");
    expect(readme).toContain("## Setup");
    expect(readme).toContain("## Tabs");
    expect(readme).toContain("## Architecture");
  });

  it("docs/MODEL.md exists with EUV-up framework", () => {
    const doc = fs.readFileSync("docs/MODEL.md", "utf-8");
    expect(doc).toContain("EUV-up framework");
    expect(doc).toContain("Bit-trade-ratio");
    expect(doc).toContain("Valuation frameworks");
  });

  it("docs/USAGE.md exists with daily workflow", () => {
    const doc = fs.readFileSync("docs/USAGE.md", "utf-8");
    expect(doc).toContain("Daily workflow");
    expect(doc).toContain("Updating for a new earnings print");
    expect(doc).toContain("Adding a new scenario");
  });

  it(".env.example exists with auth + analytics vars", () => {
    const env = fs.readFileSync(".env.example", "utf-8");
    expect(env).toContain("AUTH_SECRET");
    expect(env).toContain("ANALYTICS");
  });

  it("PHASE_REPORTS.md tracks all 8 phases F-M", () => {
    const reports = fs.readFileSync("PHASE_REPORTS.md", "utf-8");
    for (const phase of ["Phase F", "Phase G", "Phase H", "Phase I", "Phase J", "Phase K", "Phase L"]) {
      expect(reports).toContain(phase);
    }
  });
});

describe("Phase M — Build outputs", () => {
  it("package.json has all expected scripts", () => {
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf-8"));
    expect(pkg.scripts.dev).toBeTruthy();
    expect(pkg.scripts.build).toBeTruthy();
    expect(pkg.scripts.test).toBeTruthy();
    expect(pkg.scripts.lint).toBeTruthy();
    expect(pkg.scripts.typecheck).toBeTruthy();
    expect(pkg.scripts["workbook:build"]).toBeTruthy();
    expect(pkg.scripts["workbook:extract"]).toBeTruthy();
  });

  it("workbook.xlsx exists and is non-empty", () => {
    const stat = fs.statSync("workbook.xlsx");
    expect(stat.size).toBeGreaterThan(10_000);
  });
});

describe("Phase M — Tab integration", () => {
  it("AppShell registers all 12 tabs", () => {
    const shell = fs.readFileSync("components/AppShell.tsx", "utf-8");
    const tabs = [
      "valuation", "ev", "mc", "collab", "calib", "benchmarks", "memo",
      "viz", "sensitivity", "pnl", "asp", "balance", "demand", "supply",
    ];
    for (const t of tabs) {
      expect(shell).toContain(`value="${t}"`);
    }
  });
});
