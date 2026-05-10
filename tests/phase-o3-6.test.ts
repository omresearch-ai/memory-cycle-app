// Phase O3-O6 — cadence, trackers, suggestions, surprise comments.

import { describe, it, expect } from "vitest";
import { cadenceRows, listQuartersForTicker } from "@/lib/cadence";
import {
  DEFAULT_TRACKERS, isStale, generateSuggestions,
} from "@/lib/trackers";
import { detectSurprise, composeSurpriseComment } from "@/lib/earnings";

const O = {
  aspMultiplierByProduct: { DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1 },
  muHbmMixMultiplier: 1, hbmAspHaircut: 1, dramAspHaircut: 1, gmCompression: 0, fy27HbmUnitsUplift: 1,
  peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
};

describe("Phase O3 — Quarterly Cadence", () => {
  it("listQuartersForTicker returns 3 quarters for MU", () => {
    expect(listQuartersForTicker("MU").length).toBeGreaterThanOrEqual(3);
  });

  it("cadenceRows returns 4 metrics (Rev, GM, OP, EPS)", () => {
    const rows = cadenceRows("base-consensus", O, "MU", "3Q FY26");
    expect(rows.length).toBe(4);
    expect(rows.map((r) => r.metric)).toEqual(["Revenue", "GM%", "OP", "EPS"]);
  });

  it("each row has model + cons + delta + direction", () => {
    const rows = cadenceRows("base-consensus", O, "MU", "3Q FY26");
    for (const r of rows) {
      expect(r.modelValue).toBeGreaterThan(0);
      expect(r.consValue).toBeGreaterThan(0);
      expect(["upside", "downside", "flat"]).toContain(r.direction);
    }
  });
});

describe("Phase O4 — Monthly trackers", () => {
  it("DEFAULT_TRACKERS includes 7 trackers", () => {
    expect(DEFAULT_TRACKERS.length).toBe(7);
  });

  it("isStale returns true for tracker > frequency × 1.5 old", () => {
    const t = DEFAULT_TRACKERS[0]; // weekly
    const oldDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const stale = { ...t, frequency: "weekly" as const, lastUpdated: oldDate };
    expect(isStale(stale)).toBe(true);
  });

  it("isStale returns false for fresh tracker", () => {
    const fresh = { ...DEFAULT_TRACKERS[0], lastUpdated: new Date().toISOString().slice(0, 10) };
    expect(isStale(fresh)).toBe(false);
  });
});

describe("Phase O5 — Auto-Refresh suggestions", () => {
  it("generateSuggestions returns suggestions for tracker YoY changes", () => {
    const suggs = generateSuggestions(DEFAULT_TRACKERS);
    expect(suggs.length).toBeGreaterThan(0);
  });

  it("suggestion has reasoning + proposed value + override key", () => {
    const suggs = generateSuggestions(DEFAULT_TRACKERS);
    for (const s of suggs) {
      expect(s.reasoning).toBeTruthy();
      expect(s.proposedValue).toBeGreaterThan(0);
      expect(s.override).toBeTruthy();
    }
  });

  it("suggestion direction matches YoY sign", () => {
    // Bernstein Korea HBM tracker is +46% YoY → should propose >1.0 multiplier
    const suggs = generateSuggestions(DEFAULT_TRACKERS);
    const hbmSugg = suggs.find((s) => s.trackerId === "bernstein-korea-hbm");
    expect(hbmSugg).toBeTruthy();
    expect(hbmSugg!.proposedValue).toBeGreaterThan(1.0);
  });
});

describe("Phase O6 — Surprise auto-comment", () => {
  it("detectSurprise + composeSurpriseComment produces auditable comment", () => {
    const s = detectSurprise("MU", "3Q FY26", "EPS", 12, 14)!;
    const c = composeSurpriseComment(s, "base-consensus");
    expect(c.targetRef).toContain("earnings:MU:3Q FY26:EPS");
    expect(c.text).toContain("beat");
    expect(c.text).toContain("MU");
    expect(c.text).toContain("@team");
  });

  it("major surprise tag appears in comment text", () => {
    const s = detectSurprise("MU", "3Q FY26", "EPS", 10, 14)!; // +40% major
    const c = composeSurpriseComment(s, "base-consensus");
    expect(c.text).toContain("major");
  });

  it("scenario-aware cause inference for bull EPS miss", () => {
    const s = detectSurprise("MU", "3Q FY26", "EPS", 14, 11)!; // miss
    const c = composeSurpriseComment(s, "davidson-bull");
    expect(c.text).toMatch(/over-states|GM expansion/i);
  });
});
