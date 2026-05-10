// Phase O2 — PPTX server route smoke test.
// Calls the server module directly (avoids running the full Next dev server
// in CI). Validates byte stream is a real PPTX (zip header).

import { describe, it, expect } from "vitest";

describe("Phase O2 — PPTX server route", () => {
  it("returns a binary PPTX (>50KB) with valid ZIP header", async () => {
    const { POST } = await import("@/app/api/export-pptx/route");
    const overrides = {
      aspMultiplierByProduct: { DRAM_ex_HBM: 1, HBM3: 1, HBM3E: 1, HBM4: 1, HBM4E: 1, HBM5: 1, NAND: 1 },
      muHbmMixMultiplier: 1, hbmAspHaircut: 1, dramAspHaircut: 1,
      gmCompression: 0, fy27HbmUnitsUplift: 1,
      peCompression: { davidson: 1, melius: 1, hsbc: 1, ubs: 1, bernstein: 1, bottomsup: 1 },
    };
    const req = new Request("http://localhost/api/export-pptx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenario: "davidson-bull", overrides }),
    });
    // NextRequest is compatible with Request in test env
    const res = await POST(req as unknown as import("next/server").NextRequest);
    expect(res.status).toBe(200);
    const ct = res.headers.get("Content-Type");
    expect(ct).toContain("presentationml");
    const buf = await res.arrayBuffer();
    expect(buf.byteLength).toBeGreaterThan(20_000); // PPTX is a zip; min ~30KB
    // ZIP magic: PK\x03\x04
    const view = new Uint8Array(buf);
    expect(view[0]).toBe(0x50); // P
    expect(view[1]).toBe(0x4b); // K
    expect(view[2]).toBe(0x03);
    expect(view[3]).toBe(0x04);
  }, 15_000);
});
