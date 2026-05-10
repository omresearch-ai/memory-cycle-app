// Phase O2 — PPTX export via Next.js API route. Server-side keeps
// pptxgenjs's node:https import OUT of the client bundle.
//
// POST { scenario, overrides } → binary PPTX response.

import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { SCENARIO_CARDS, SCENARIO_THESIS } from "@/data/presets";
import type { ScenarioId } from "@/lib/types";

const SCENARIO_DISPLAY: Record<string, string> = {
  "davidson-bull": "Davidson Bull",
  "melius-aggressive": "Melius Aggressive",
  "super-cycle": "Super-Cycle",
  "base-consensus": "Calibrated Base",
  "workbook-defaults": "Workbook Defaults",
  "sell-side-median": "Sell-Side Median",
  "bear-samsung-flood": "Bear-A: Samsung HBM4 Flood",
  "bear-china-overcap": "Bear-B: China Overcapacity",
  "bear-ai-capex-pause": "Bear-C: AI Capex Pause",
  "bear-cyclical-crash": "Bear-D: Cyclical Crash",
  "bear-geopolitical": "Bear-E: Geopolitical Shock",
  "pe-de-rate": "PE De-Rate Stress",
  "user-saved": "User Saved",
  custom: "Custom",
};

interface PostBody {
  scenario: ScenarioId;
  overrides: import("@/lib/store").UIOverrides;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as PostBody;
    const { scenario, overrides } = body;

    // Lazy import on server side — pptxgenjs node deps are fine here.
    const PptxgenModule = await import("pptxgenjs");
    const Pptxgen = (PptxgenModule.default ?? PptxgenModule) as unknown as new () => {
      layout: string;
      addSlide: () => {
        addText: (
          text: string | { text: string; options?: Record<string, unknown> }[],
          opts: Record<string, unknown>,
        ) => void;
      };
      write: (opts: { outputType: string }) => Promise<Buffer>;
    };

    const pres = new Pptxgen();
    pres.layout = "LAYOUT_WIDE";

    const out = runModel(buildInputs(scenario, overrides));
    const card = SCENARIO_CARDS[scenario];
    const muV = out.valuation.byTicker.MU?.results ?? [];
    const skV = out.valuation.byTicker.SK_Hynix?.results ?? [];
    const muD = muV.find((r) => r.framework === "davidson_PE_FY30");
    const muM = muV.find((r) => r.framework === "melius_PE_FY28");
    const skU = skV.find((r) => r.framework === "ubs_PB_NTM");
    const date = new Date().toISOString().slice(0, 10);

    // S1 Title
    let s = pres.addSlide();
    s.addText("Memory Cycle Thesis", { x: 0.5, y: 1.5, w: 12, h: 1, fontSize: 36, bold: true });
    s.addText(`MU + SK Hynix — ${SCENARIO_DISPLAY[scenario] ?? scenario}`, {
      x: 0.5, y: 2.7, w: 12, h: 0.6, fontSize: 22, color: "666666",
    });
    s.addText(`${date} · Anchored to Davidson, UBS, Bernstein, Melius, JPM, HSBC`, {
      x: 0.5, y: 3.5, w: 12, h: 0.4, fontSize: 14, color: "888888",
    });

    // S2 TL;DR
    s = pres.addSlide();
    s.addText("TL;DR", { x: 0.5, y: 0.3, w: 12, h: 0.6, fontSize: 24, bold: true });
    s.addText(
      [
        { text: `MU PT: $${muD?.pt.toFixed(0) ?? "—"} (Davidson) / $${muM?.pt.toFixed(0) ?? "—"} (Melius)`, options: { fontSize: 16, bullet: true } },
        { text: `SK Hynix PT: KRW${((skU?.pt ?? 0) / 1000).toFixed(0)}k (UBS)`, options: { fontSize: 16, bullet: true } },
        { text: "Current price: $130 / KRW1,070k", options: { fontSize: 16, bullet: true } },
        { text: `MU upside: ${(((muD?.pt ?? 0) / 130 - 1) * 100).toFixed(0)}% on Davidson`, options: { fontSize: 16, bullet: true } },
        { text: `Scenario cluster: ${card.cluster}`, options: { fontSize: 16, bullet: true } },
      ],
      { x: 0.5, y: 1.0, w: 12, h: 4 },
    );

    // S3 Thesis
    s = pres.addSlide();
    s.addText("Thesis", { x: 0.5, y: 0.3, w: 12, h: 0.6, fontSize: 24, bold: true });
    s.addText(SCENARIO_THESIS[scenario], {
      x: 0.5, y: 1.0, w: 12, h: 1.2, fontSize: 16, italic: true,
    });
    s.addText(
      card.mechanism.map((m) => ({ text: m, options: { fontSize: 14, bullet: true } })),
      { x: 0.5, y: 2.5, w: 12, h: 4 },
    );

    // S4 Cycle phase
    s = pres.addSlide();
    s.addText("Cycle Phase (FY30)", { x: 0.5, y: 0.3, w: 12, h: 0.6, fontSize: 24, bold: true });
    const dramT = out.balance.rawTightness.DRAM_ex_HBM[2030];
    let hbmT = 0; let hbmCount = 0;
    for (const g of ["HBM3E", "HBM4", "HBM4E", "HBM5"] as const) {
      if (out.balance.bitEffectiveHBMTightness[g][2030] > 0) {
        hbmT += out.balance.bitEffectiveHBMTightness[g][2030];
        hbmCount++;
      }
    }
    hbmT = hbmCount > 0 ? Math.min(5, hbmT / hbmCount) : 0;
    const nandT = out.balance.rawTightness.NAND[2030];
    s.addText([
      { text: `DRAM ex-HBM: tightness ${dramT.toFixed(2)}`, options: { fontSize: 16, bullet: true } },
      { text: `HBM (bit-effective): tightness ${hbmT.toFixed(2)}`, options: { fontSize: 16, bullet: true } },
      { text: `NAND: tightness ${nandT.toFixed(2)}`, options: { fontSize: 16, bullet: true } },
    ], { x: 0.5, y: 1.0, w: 12, h: 3 });

    // S5 Value chain
    s = pres.addSlide();
    s.addText("Value Chain (FY30)", { x: 0.5, y: 0.3, w: 12, h: 0.6, fontSize: 24, bold: true });
    const muRev = out.pnl.perMaker.Micron.revenueTotal[2030];
    const skRev = out.pnl.perMaker.SK_Hynix.revenueTotal[2030] / 1440 / 1000;
    s.addText([
      { text: `MU FY30 revenue: $${(muRev / 1000).toFixed(1)}B`, options: { fontSize: 16, bullet: true } },
      { text: `MU FY30 EPS: $${out.pnl.perMaker.Micron.eps[2030].toFixed(0)}`, options: { fontSize: 16, bullet: true } },
      { text: `SK Hynix FY30 revenue: $${skRev.toFixed(1)}B (USD)`, options: { fontSize: 16, bullet: true } },
      { text: `SK Hynix FY30 EPS: KRW${(out.pnl.perMaker.SK_Hynix.eps[2030] / 1000).toFixed(0)}k`, options: { fontSize: 16, bullet: true } },
    ], { x: 0.5, y: 1.0, w: 12, h: 4 });

    // S6 Sensitivity
    s = pres.addSlide();
    s.addText("Sensitivity drivers", { x: 0.5, y: 0.3, w: 12, h: 0.6, fontSize: 24, bold: true });
    s.addText([
      { text: "Top 3 drivers of MU PT (±10% perturbation):", options: { fontSize: 16, bold: true } },
      { text: "1. Davidson PE multiple — ±$67 swing (linear)", options: { fontSize: 14, bullet: true } },
      { text: "2. GM band — ±$50 swing", options: { fontSize: 14, bullet: true } },
      { text: "3. HBM ASP — ±$40 swing", options: { fontSize: 14, bullet: true } },
      { text: "Bottom line: multiple compression matters more than EPS in bears.", options: { fontSize: 14, italic: true } },
    ], { x: 0.5, y: 1.0, w: 12, h: 5 });

    // S7 Bull → Bear range
    s = pres.addSlide();
    s.addText("Bull → Bear range", { x: 0.5, y: 0.3, w: 12, h: 0.6, fontSize: 24, bold: true });
    const bullOut = runModel(buildInputs("davidson-bull", overrides));
    const bearOut = runModel(buildInputs("bear-cyclical-crash", overrides));
    const bullMu = bullOut.valuation.byTicker.MU?.results.find((r) => r.framework === "davidson_PE_FY30")?.pt ?? 0;
    const bearMu = bearOut.valuation.byTicker.MU?.results.find((r) => r.framework === "davidson_PE_FY30")?.pt ?? 0;
    s.addText([
      { text: `Bull (Davidson): MU $${bullMu.toFixed(0)}`, options: { fontSize: 16, bullet: true } },
      { text: `Active scenario: MU $${muD?.pt.toFixed(0) ?? "—"}`, options: { fontSize: 16, bullet: true } },
      { text: `Bear (Cyclical Crash): MU $${bearMu.toFixed(0)}`, options: { fontSize: 16, bullet: true } },
      { text: `Range: ${(((bullMu - bearMu) / bearMu) * 100).toFixed(0)}% bull/bear spread`, options: { fontSize: 14, italic: true } },
    ], { x: 0.5, y: 1.0, w: 12, h: 4 });

    // S8 Bottom line
    s = pres.addSlide();
    s.addText("Bottom line", { x: 0.5, y: 0.3, w: 12, h: 0.6, fontSize: 24, bold: true });
    s.addText([
      { text: `PT range: $${bearMu.toFixed(0)} – $${bullMu.toFixed(0)}`, options: { fontSize: 18, bold: true } },
      { text: `Conviction: ${card.cluster === "bull" ? "high" : card.cluster === "base" ? "medium" : "asymmetric (downside hedge)"}`, options: { fontSize: 16, bullet: true } },
      { text: "What to watch:", options: { fontSize: 16, bold: true } },
      ...card.watchFor.slice(0, 3).map((w) => ({ text: w, options: { fontSize: 14, bullet: true } })),
    ], { x: 0.5, y: 1.0, w: 12, h: 5 });

    const buf = await pres.write({ outputType: "nodebuffer" });
    return new NextResponse(buf as unknown as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="memory-cycle-${scenario}-${date}.pptx"`,
      },
    });
  } catch (e) {
    console.error("PPTX route error:", e);
    return NextResponse.json(
      { error: (e as Error).message },
      { status: 500 },
    );
  }
}
