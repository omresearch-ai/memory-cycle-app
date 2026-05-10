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
  // Loose typing — jspdf-autotable's CellHookData has more shape than we
  // need; kept as `unknown` here so we don't have to track upstream changes.
  didParseCell?: (data: unknown) => void;
}

export type ApplyAutoTableType = (
  doc: jsPDFType,
  options: AutoTableOptions,
) => void;
