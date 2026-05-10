"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";

type ExportFormat = "xlsx" | "pdf" | "pptx";

export function ExportButton() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  async function exportXlsx() {
    setBusy("xlsx");
    try {
      const [{ buildWorkbook }, ExcelJS] = await Promise.all([
        import("@/lib/export"),
        import("exceljs"),
      ]);
      const wb = await buildWorkbook(scenario, overrides, ExcelJS.default ?? ExcelJS);
      const buffer = await wb.xlsx.writeBuffer();
      download(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        fileName("xlsx"),
      );
    } catch (e) {
      console.error("XLSX export failed:", e);
    } finally {
      setBusy(null);
    }
  }

  async function exportPdf() {
    setBusy("pdf");
    try {
      const [{ buildPdf }, jsPDFMod, autoTableMod] = await Promise.all([
        import("@/lib/export-pdf"),
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const jsPDFCtor = jsPDFMod.default ?? jsPDFMod.jsPDF;
      // jspdf-autotable's TS types diverge from our minimal shim; cast at
      // the boundary so the rest of the chain stays loosely coupled.
      const autoTable = (autoTableMod.default ?? autoTableMod) as Parameters<
        typeof buildPdf
      >[3];
      const doc = await buildPdf(scenario, overrides, jsPDFCtor, autoTable);
      const blob = doc.output("blob");
      download(blob, fileName("pdf"));
    } catch (e) {
      console.error("PDF export failed:", e);
    } finally {
      setBusy(null);
    }
  }

  function fileName(ext: string): string {
    const stamp = new Date().toISOString().slice(0, 10);
    return `memory-cycle-${scenario}-${stamp}.${ext}`;
  }

  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Phase O2: PPTX via server-side API route. Client POSTs scenario
  // state, server returns binary PPTX. pptxgenjs lives in serverless
  // function runtime — never enters client bundle.
  async function exportPptx() {
    setBusy("pptx");
    try {
      const res = await fetch("/api/export-pptx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario, overrides }),
      });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const blob = await res.blob();
      download(blob, fileName("pptx"));
    } catch (e) {
      console.error("PPTX export failed:", e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="secondary" size="sm" onClick={exportXlsx}
        disabled={busy !== null} className="text-xs"
      >
        {busy === "xlsx" ? "Building…" : "Export XLSX"}
      </Button>
      <Button
        variant="secondary" size="sm" onClick={exportPdf}
        disabled={busy !== null} className="text-xs"
      >
        {busy === "pdf" ? "Building…" : "Export PDF"}
      </Button>
      <Button
        variant="secondary" size="sm" onClick={exportPptx}
        disabled={busy !== null} className="text-xs"
      >
        {busy === "pptx" ? "Building…" : "Export PPTX"}
      </Button>
    </div>
  );
}
