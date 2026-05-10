// Phase I — collaboration: comments, mentions, snapshots, share links.

import { describe, it, expect, beforeEach } from "vitest";
import {
  parseMentions, encodeShareLinkRaw, decodeShareLinkRaw,
} from "@/lib/collab";

// Reset localStorage if available (jsdom env should provide it).
beforeEach(() => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.clear();
    }
  } catch {
    // ignore
  }
});

describe("Phase I — comments + mentions", () => {
  it("parseMentions extracts @-handles", () => {
    expect(parseMentions("hey @alice and @bob check this")).toEqual(["alice", "bob"]);
    expect(parseMentions("no mentions here")).toEqual([]);
    expect(parseMentions("@solo")).toEqual(["solo"]);
  });
});

describe("Phase I — share-link roundtrip", () => {
  it("encode → decode preserves scenario + overrides", () => {
    const scenario = "davidson-bull";
    const overrides = {
      aspMultiplierByProduct: { HBM4: 1.5 },
      muHbmMixMultiplier: 1.2,
      hbmAspHaircut: 0.9,
    };
    const b64 = encodeShareLinkRaw(scenario, overrides, "Bull case");
    const decoded = decodeShareLinkRaw(b64);
    expect(decoded?.scenario).toBe("davidson-bull");
    expect(decoded?.thesis).toBe("Bull case");
    expect(decoded?.overrides).toEqual(overrides);
  });

  it("decoder returns null on garbage input", () => {
    expect(decodeShareLinkRaw("not-base64!@#$")).toBeNull();
  });

  it("encoded size for typical scenario stays under 50KB", () => {
    const overrides = {
      aspMultiplierByProduct: {
        DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1,
      },
      muHbmMixMultiplier: 1, hbmAspHaircut: 1, dramAspHaircut: 1,
      gmCompression: 0, fy27HbmUnitsUplift: 1,
      peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
    };
    const b64 = encodeShareLinkRaw("base-consensus", overrides, "Sample");
    expect(b64.length).toBeLessThan(50_000);
  });
});

describe("Phase I — comments storage roundtrip (jsdom)", () => {
  it("addComment + listComments works in jsdom env", async () => {
    const { addComment, listComments, setIdentity } = await import("@/lib/collab");
    setIdentity("test-user");
    const before = listComments().length;
    const c = addComment("panel:dashboard:KPI-mu-pt-davidson", "looks aggressive");
    expect(c.author).toBe("test-user");
    expect(c.text).toBe("looks aggressive");
    expect(listComments().length).toBe(before + 1);
  });
});

describe("Phase I — snapshot save/load roundtrip", () => {
  it("saveSnapshot + listSnapshots preserves all fields", async () => {
    const { saveSnapshot, listSnapshots, setIdentity } = await import("@/lib/collab");
    setIdentity("alice");
    const before = listSnapshots().length;
    const s = saveSnapshot(
      "Bull for IC",
      "Davidson + Melius converge",
      "davidson-bull",
      { hbmAspHaircut: 1.0 },
    );
    expect(s.name).toBe("Bull for IC");
    expect(s.scenario).toBe("davidson-bull");
    expect(listSnapshots().length).toBe(before + 1);
  });
});

describe("Phase I — audit log appends", () => {
  it("appendAudit + listAudit roundtrip", async () => {
    const { appendAudit, listAudit, setIdentity } = await import("@/lib/collab");
    setIdentity("audit-test");
    const before = listAudit().length;
    appendAudit("set-asp", "HBM4 ASP × 1.5", "davidson-bull");
    expect(listAudit().length).toBe(before + 1);
    const last = listAudit()[listAudit().length - 1];
    expect(last.action).toBe("set-asp");
    expect(last.scenarioActive).toBe("davidson-bull");
  });
});
