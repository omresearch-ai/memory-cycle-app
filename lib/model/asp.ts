// Phase C ASP engine.
//
// Pass-through of the workbook ASP_Path. Scenario knobs are applied here
// (data/presets.ts mutates the inputs upstream — see runModel). Stored as
// USD/Gb for all products; KRW makers convert at the FX rate downstream
// in pnl.ts.

import { PRODUCTS, YEARS, type ByYear, type Product } from "@/data/constants";
import type { ASPOutputs, PnLInputs } from "@/lib/types";

export function aspModel(inputs: PnLInputs): ASPOutputs {
  const aspByProduct = {} as Record<Product, ByYear<number>>;
  for (const p of PRODUCTS) {
    aspByProduct[p] = {} as ByYear<number>;
    for (const y of YEARS) {
      aspByProduct[p][y] = inputs.aspPath[p]?.[y] ?? 0;
    }
  }
  return { aspByProduct };
}
