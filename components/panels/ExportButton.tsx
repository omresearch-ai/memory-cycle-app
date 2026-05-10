"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";

export function ExportButton() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    try {
      // Dynamic imports keep exceljs out of the initial client bundle —
      // export is rare and only happens on demand.
      const [{ buildWorkbook }, ExcelJS] = await Promise.all([
        import("@/lib/export"),
        import("exceljs"),
      ]);
      const wb = await buildWorkbook(scenario, overrides, ExcelJS.default ?? ExcelJS);
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const stamp = new Date().toISOString().slice(0, 10);
      a.download = `memory-cycle-${scenario}-${stamp}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Export failed:", e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={handleClick}
      disabled={busy}
      className="text-xs"
    >
      {busy ? "Building…" : "Export XLSX"}
    </Button>
  );
}
