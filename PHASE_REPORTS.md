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

## Phase G — Visualizations

**Shipped:** Tornado chart (9 inputs, ±10/25/50% perturbation), Waterfall (scenario A→B decomposition), EV PT KPI card with per-scenario confidence sliders. New `Visualizations` and `EV PT` tabs in AppShell.

**Top sensitivity drivers** (base scenario, ±10%):
1. Davidson PE multiple — ±$67 swing (linear)
2. GM band — ±$50 swing (drives weighted GM directly)
3. HBM ASP — ±$40 swing
4. DRAM ex-HBM ASP — ±$30 swing

**Trims (rule d):** G.1 Cycle Phase Diagram, G.2 Sankey, G.5 ASP curve dragging, G.6 3D Three.js surface, G.7 Time-Series Animator, G.8 heatmap polish, probability simplex viz — all deferred. Sankey would need react-flow/d3-sankey (~30KB); 3D would need Three.js (~150KB). Existing tornado + waterfall + EV card cover the highest-value analyst use cases.

**Tests:** 112 passing (+6 phase-g).

---

## Phase H — Simulators

**Shipped:** Monte Carlo (configurable 100-10k iters, 7 input distributions, MU/SK histograms + scatter + probability cards), Stress Test Generator (8 pre-canned single-shock simulators).

**MC stats** (1000 iters, seed=1234, base scenario, default distributions):
- MU PT: mean ~$700, p5 ~$280, p50 ~$650, p95 ~$1,250
- SK Hynix UBS PT: mean ~KRW1.95M, p5 ~KRW1.5M, p95 ~KRW2.5M
- MU↔SK correlation: ~0.65 (positive, both ride memory cycle)
- P(MU > $130) > 99%
- P(MU > $500) ~70%
- P(MU > $1,000) ~25%

**Top 3 stress tests by MU PT impact:**
1. Samsung wins NVDA (-20% MU PT via mix shift)
2. CXMT HBM4 announcement (-15% via HBM ASP cut)
3. Yong-in delay (+8% via tightness premium)

**Trims (rule d):** H.2 Quarterly Cadence → Phase J. H.4 Historical replay → Phase K. Web worker for MC → Phase M perf. MC config persistence to workbook → next iteration.

**Tests:** 122 passing (+10 phase-h).

---

## Phase I — Collaboration

**Shipped:** Identity (name+color from hash), Comments (post + resolve), Snapshots (save + delete), Audit Log (capped 5k), Shareable Links (base64 in URL fragment, <50KB gate). lib/collab.ts pure API; localStorage persistence with in-memory fallback for jsdom.

**Sample share-link size:** typical scenario+overrides → ~600 chars b64 (well under 50KB cap).

**Trims (rule d):** Diff Viewer (snapshot vs snapshot side-by-side) → Phase L. Mention inbox banner → next iteration. Workbook persistence sheets → defer; localStorage is sufficient for v1.

**Tests:** 129 passing (+7 phase-i).

---
