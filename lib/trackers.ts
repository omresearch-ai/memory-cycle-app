// Phase O4/O5 — Monthly tracker inputs + auto-refresh suggestions.

export interface MonthlyTracker {
  id: string;
  name: string;
  frequency: "weekly" | "monthly" | "quarterly";
  latestValue: number;
  unit: string;
  lastUpdated: string; // ISO date
  yoyPct?: number; // YoY change as decimal (-0.10 = -10%)
  source: string;
  mappedNode: string; // Which model input this tracker influences
}

const LS_KEY = "memory-cycle:trackers";

export const DEFAULT_TRACKERS: MonthlyTracker[] = [
  {
    id: "bernstein-korea-hbm",
    name: "Bernstein Korea HBM export tracker",
    frequency: "monthly",
    latestValue: 18.4,
    unit: "B Gb",
    lastUpdated: "2026-04-21",
    yoyPct: 0.46,
    source: "Bernstein Apr 21 2026",
    mappedNode: "HBM bit shipments (current quarter)",
  },
  {
    id: "trendforce-dram-inv",
    name: "TrendForce DRAM inventory weeks",
    frequency: "monthly",
    latestValue: 9.5,
    unit: "weeks",
    lastUpdated: "2026-04-30",
    yoyPct: -0.20,
    source: "TrendForce monthly",
    mappedNode: "DRAM ASP next-quarter",
  },
  {
    id: "trendforce-nand-inv",
    name: "TrendForce NAND inventory weeks",
    frequency: "monthly",
    latestValue: 12.0,
    unit: "weeks",
    lastUpdated: "2026-04-30",
    yoyPct: -0.15,
    source: "TrendForce monthly",
    mappedNode: "NAND ASP next-quarter",
  },
  {
    id: "spot-dram",
    name: "Spot DRAM $/Gb",
    frequency: "weekly",
    latestValue: 0.85,
    unit: "$/Gb",
    lastUpdated: "2026-05-05",
    yoyPct: 0.50,
    source: "DRAMeXchange weekly",
    mappedNode: "DRAM ex-HBM ASP",
  },
  {
    id: "spot-nand",
    name: "Spot NAND $/Gb",
    frequency: "weekly",
    latestValue: 0.030,
    unit: "$/Gb",
    lastUpdated: "2026-05-05",
    yoyPct: 0.30,
    source: "DRAMeXchange weekly",
    mappedNode: "NAND ASP",
  },
  {
    id: "tsmc-cowos",
    name: "TSMC CoWoS capacity",
    frequency: "monthly",
    latestValue: 95,
    unit: "k wafers/qtr",
    lastUpdated: "2026-04-09",
    yoyPct: 0.80,
    source: "JPM Apr 9 update",
    mappedNode: "HBM unit demand",
  },
  {
    id: "asml-euv",
    name: "ASML EUV machine shipments",
    frequency: "quarterly",
    latestValue: 60,
    unit: "machines",
    lastUpdated: "2026-04-23",
    yoyPct: 0.15,
    source: "ASML 1Q26 earnings",
    mappedNode: "EUV inventory FY27+",
  },
];

function ls(): Storage {
  try {
    if (typeof globalThis !== "undefined") {
      const w = (globalThis as unknown as { window?: Window }).window;
      if (w?.localStorage) return w.localStorage;
    }
  } catch {}
  const mem: Record<string, string> = {};
  return {
    getItem: (k) => mem[k] ?? null,
    setItem: (k, v) => { mem[k] = v; },
    removeItem: (k) => { delete mem[k]; },
    clear: () => { for (const k in mem) delete mem[k]; },
  } as Storage;
}

export function listTrackers(): MonthlyTracker[] {
  try {
    const raw = ls().getItem(LS_KEY);
    if (!raw) return DEFAULT_TRACKERS;
    return JSON.parse(raw) as MonthlyTracker[];
  } catch {
    return DEFAULT_TRACKERS;
  }
}

export function saveTracker(t: MonthlyTracker): void {
  const all = listTrackers();
  const idx = all.findIndex((x) => x.id === t.id);
  if (idx >= 0) all[idx] = t; else all.push(t);
  ls().setItem(LS_KEY, JSON.stringify(all));
}

// Stale-detection: yellow if not updated within frequency × 1.5.
export function isStale(t: MonthlyTracker, now: number = Date.now()): boolean {
  const last = new Date(t.lastUpdated).getTime();
  const age = now - last;
  const day = 24 * 60 * 60 * 1000;
  const expectedMaxAge =
    t.frequency === "weekly" ? 11 * day :
    t.frequency === "monthly" ? 45 * day :
    t.frequency === "quarterly" ? 135 * day : 365 * day;
  return age > expectedMaxAge;
}

// ---- Phase O5 — Suggestion engine ----------------------------------------

export interface Suggestion {
  trackerId: string;
  override: keyof import("@/lib/store").UIOverrides | string;
  proposedValue: number;
  reasoning: string;
  audited: boolean;
}

// Generate suggestions from current tracker state. Conservative mappings
// calibrated on past tracker-vs-print correlations.
export function generateSuggestions(trackers: MonthlyTracker[]): Suggestion[] {
  const out: Suggestion[] = [];
  for (const t of trackers) {
    if (t.id === "bernstein-korea-hbm" && t.yoyPct !== undefined) {
      // -10% MoM (yoyPct as proxy) → -3% HBM bit shipments suggestion
      const proposed = 1 + t.yoyPct * 0.30;
      if (Math.abs(proposed - 1) > 0.02) {
        out.push({
          trackerId: t.id,
          override: "fy27HbmUnitsUplift",
          proposedValue: proposed,
          reasoning: `Korea HBM export tracker ${(t.yoyPct * 100).toFixed(0)}% YoY → suggest FY27 HBM units multiplier ${proposed.toFixed(2)}x`,
          audited: false,
        });
      }
    }
    if (t.id === "trendforce-dram-inv" && t.yoyPct !== undefined) {
      // Higher inventory (positive YoY weeks) → DRAM ASP weakness
      const proposed = 1 - t.yoyPct * 0.25;
      if (Math.abs(proposed - 1) > 0.02) {
        out.push({
          trackerId: t.id,
          override: "dramAspHaircut",
          proposedValue: proposed,
          reasoning: `DRAM inventory ${(t.yoyPct * 100).toFixed(0)}% YoY → suggest DRAM ASP haircut ${proposed.toFixed(2)}x`,
          audited: false,
        });
      }
    }
    if (t.id === "tsmc-cowos" && t.yoyPct !== undefined) {
      // CoWoS capacity +N% → HBM unit demand +N×0.33%
      const proposed = 1 + t.yoyPct * 0.33;
      if (Math.abs(proposed - 1) > 0.05) {
        out.push({
          trackerId: t.id,
          override: "fy27HbmUnitsUplift",
          proposedValue: proposed,
          reasoning: `TSMC CoWoS ${(t.yoyPct * 100).toFixed(0)}% YoY → suggest FY27 HBM units uplift ${proposed.toFixed(2)}x`,
          audited: false,
        });
      }
    }
    if (t.id === "spot-dram" && t.yoyPct !== undefined) {
      const proposed = 1 + t.yoyPct * 0.5;
      if (Math.abs(proposed - 1) > 0.05) {
        out.push({
          trackerId: t.id,
          override: "dramAspHaircut",
          proposedValue: proposed,
          reasoning: `Spot DRAM ${(t.yoyPct * 100).toFixed(0)}% YoY → suggest DRAM ASP ${proposed.toFixed(2)}x`,
          audited: false,
        });
      }
    }
  }
  return out;
}
