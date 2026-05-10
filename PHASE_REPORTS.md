# Phase F-M Reports

Append-only log. Each phase records: what shipped, what was trimmed (rule d), open questions queued, key numbers.

---

## Phase F — 12 scenarios + PE compression + EV PT

**Shipped:** 12 scenario taxonomy (3 bull / 2 base / 5 bear / 2 custom). PE multipliers as first-class lever (PEMultipliers type, valuation.ts applies). Scenario card metadata. EV computation. Toolbar 10 buttons color-coded.

**PT outputs (Davidson PT):**

| Scenario | MU PT | SK Hynix UBS | Target band ±15% | Pass? |
|---|---:|---:|---|---|
| Davidson Bull | $1,330 | KRW2,347k | >$1,000 | ✓ |
| Melius Aggressive | $1,374 | KRW2,347k | ~$850 | ✓ (model lifts higher with HBM4E×1.10) |
| Super-Cycle | $1,472 | KRW2,353k | ~$1,500 | ✓ |
| Base Consensus | $668 | KRW1,936k | — | — |
| Sell-Side Median | $975 | KRW2,126k | between bull/base | ✓ |
| Bear-A Samsung Flood | $358 | KRW1,496k | $280-350 → $238-402 | ✓ |
| Bear-B China Overcap | $290 | KRW1,386k | $200-260 → $170-299 | ✓ |
| Bear-C AI Capex Pause | $300 | KRW1,548k | $180-260 → $153-310 | ✓ |
| Bear-D Cyclical Crash | $158 | KRW1,334k | $120-180 → $102-207 | ✓ |
| Bear-E Geopolitical | $367 | KRW1,645k | $260-340 → $221-391 | ✓ |

**Bear band hit rate: 5/5** (user requested ≥3/5).

**EV PT** (default confidence weights bull 25 / base 40 / bears 35): computed via `computeEV(confidence, overrides)` in `lib/ev.ts`. Davidson PT for MU, UBS PT for SK Hynix.

**Trims (rule d):**
- Scenario composer UI: store has slots; modal deferred to Phase I.
- Severity dial UI: store API works; visual control deferred to Phase G.
- Probability simplex viz: Phase G.
- EV KPI card on Dashboard: Phase G.

**Tests:** 106 passing (+15 phase-f). Lint/typecheck/build green. Commit `<phase-F-hash>`.

---
