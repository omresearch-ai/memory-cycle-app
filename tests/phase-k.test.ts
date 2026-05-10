// Phase K — broker triangulation + historical cycles + consensus drift.

import { describe, it, expect } from "vitest";
import {
  BROKER_ESTIMATES, HISTORICAL_CYCLES, PEER_READS, CONSENSUS_DRIFT,
} from "@/lib/benchmarks";

describe("Phase K — Broker estimates", () => {
  it("3 brokers tracked per ticker (MU + SK Hynix)", () => {
    const muBrokers = BROKER_ESTIMATES.filter((b) => b.ticker === "MU");
    const skBrokers = BROKER_ESTIMATES.filter((b) => b.ticker === "SK_Hynix");
    expect(muBrokers.length).toBe(3);
    expect(skBrokers.length).toBe(3);
  });

  it("Davidson MU PT $1,000 captured", () => {
    const d = BROKER_ESTIMATES.find((b) => b.broker === "Davidson" && b.ticker === "MU");
    expect(d?.pt).toBe(1000);
    expect(d?.flag).toBe("bull");
  });

  it("UBS SK Hynix PT KRW1,800,000 captured", () => {
    const u = BROKER_ESTIMATES.find((b) => b.broker === "UBS" && b.ticker === "SK_Hynix");
    expect(u?.pt).toBe(1_800_000);
  });
});

describe("Phase K — Historical cycles", () => {
  it("4 cycles tracked", () => {
    expect(HISTORICAL_CYCLES.length).toBe(4);
  });

  it("includes CY24-26 HBM cycle (current)", () => {
    const current = HISTORICAL_CYCLES.find((c) => c.name.includes("CY24-26"));
    expect(current).toBeTruthy();
    expect(current?.catalyst).toContain("NVIDIA");
  });
});

describe("Phase K — Peer cross-reads", () => {
  it("4 peers tracked across categories", () => {
    expect(PEER_READS.length).toBe(4);
    const cats = new Set(PEER_READS.map((p) => p.category));
    expect(cats.size).toBeGreaterThanOrEqual(3);
  });
});

describe("Phase K — Consensus drift", () => {
  it("MU FY26 EPS consensus rises from Jan to Apr 2026", () => {
    const mu = CONSENSUS_DRIFT.filter((c) => c.ticker === "MU").sort(
      (a, b) => a.date.localeCompare(b.date),
    );
    const first = mu[0];
    const last = mu[mu.length - 1];
    expect(last.fy26Eps).toBeGreaterThan(first.fy26Eps);
  });

  it("SK Hynix FY26 EPS consensus jumps post-1Q26 print", () => {
    const sk = CONSENSUS_DRIFT.filter((c) => c.ticker === "SK_Hynix").sort(
      (a, b) => a.date.localeCompare(b.date),
    );
    const last = sk[sk.length - 1];
    expect(last.notes).toContain("1Q26 beat");
  });
});
