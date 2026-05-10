// Minimal type shims for jspdf-autotable. The library re-exports a default
// function that takes (doc, options); we wrap it to keep our export-pdf.ts
// loosely coupled to upstream typing changes.

import type jsPDFType from "jspdf";

export interface AutoTableOptions {
  startY?: number;
  head?: (string | number)[][];
  body?: (string | number)[][];
  styles?: Record<string, unknown>;
  headStyles?: Record<string, unknown>;
  columnStyles?: Record<number, Record<string, unknown>>;
  didParseCell?: (data: {
    section: "head" | "body" | "foot";
    column: { index: number };
    row: { index: number };
    // jspdf-autotable's CellHookData has a strongly-typed Styles object.
    // Loose-typed here to keep our shim portable.
    cell: { text: string | string[]; styles: Record<string, unknown> };
  } & Record<string, unknown>) => void;
}

export type ApplyAutoTableType = (
  doc: jsPDFType,
  options: AutoTableOptions,
) => void;
