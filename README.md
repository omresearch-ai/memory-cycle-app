# Memory Cycle Model

MU + SK Hynix bottoms-up supply / demand / ASP / valuation model. Anchored to Davidson, UBS, Bernstein, Melius, JPM, HSBC.

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:3000 (or :3001 if 3000 is taken).

## Architecture

- **Workbook is source of truth.** All assumptions live in `workbook.xlsx`. Edit there, then `npm run workbook:extract` to regenerate `data/defaults.ts`.
- **Pure compute.** `lib/model/{supply, demand, balance, asp, pnl, valuation}.ts` are referentially-transparent functions. No IO, no mutation.
- **Scenarios as transforms.** `data/presets.ts` maps each `ScenarioId` to a `(ModelInputs) → ModelInputs` function.
- **State.** Zustand store (`lib/store.ts`) holds active scenario + UI overrides. `useOutputs()` derives `ModelOutputs` from current state.
- **UI.** Next.js 14 App Router + Tailwind + shadcn primitives + Recharts. All panels client components.

## Model layers

| Layer | File | Purpose |
|---|---|---|
| Supply | `lib/model/supply.ts` | EUV → wafer-starts → bits per maker per product per year |
| Demand | `lib/model/demand.ts` | HBM by accelerator chip, DRAM by end-market, NAND by tier |
| Balance | `lib/model/balance.ts` | Tightness = demand / supply, raw + bit-effective |
| ASP | `lib/model/asp.ts` | Per-product per-year ASP path |
| P&L | `lib/model/pnl.ts` | Per-maker revenue / GP / OpEx / OP / NI / EPS / BVPS |
| Valuation | `lib/model/valuation.ts` | 6 framework PTs per ticker (Davidson / Melius / HSBC / UBS / Bernstein / Bottoms-up) |

## Scenarios (12)

- **Bull:** Davidson Bull, Melius Aggressive, Super-Cycle
- **Base:** Base Consensus, Sell-Side Median
- **Bear:** Samsung Flood, China Overcap, AI Capex Pause, Cyclical Crash, Geopolitical
- **Custom:** User Saved (composer-saved), Composer (live scratch)

Each has thesis + mechanism + calibration anchors in `data/presets.ts → SCENARIO_CARDS`.

## Tabs

- **Valuation** — PT table per ticker per framework + cross-scenario comparison.
- **EV PT** — probability-weighted PT across 10 scenarios; per-scenario confidence sliders.
- **Monte Carlo** — 100-10,000 iterations over input distributions; histograms + scatter + probability cards.
- **Collab** — identity, comments, snapshots, audit log, shareable links.
- **Calibration** — model vs prints / consensus, calibration health score.
- **Benchmarks** — broker triangulation, consensus drift, historical cycles, peer cross-reads.
- **Memo** — auto-generated Markdown investment memo per ticker.
- **Visualizations** — Tornado sensitivity, Waterfall scenario decomposition.
- **Sensitivity** — bivariate HBM ASP × MU mix grid + side-rail stress dials.
- **P&L / ASP / Balance / Demand / Supply** — drill-down panels for each model layer.

## Commands

```bash
npm run dev              # start dev server
npm run build            # production build
npm run lint             # ESLint
npm run typecheck        # strict tsc
npm run test             # vitest
npm run workbook:build   # regenerate workbook.xlsx from build-workbook.mjs
npm run workbook:extract # regenerate data/defaults.ts from workbook.xlsx
```

## Test coverage

152+ tests across:
- Supply/demand/balance/ASP/P&L/valuation invariants and calibration gates
- 12 scenario PT bands (5/5 bears in user-target band)
- Monte Carlo determinism + distribution stats
- Stress test directionality
- Collab CRUD (comments, snapshots, audit, share links)
- Reality check 6 anchors
- Auto-memo Markdown structure
- XLSX + PDF export round-trips

## Deploy

```bash
# Vercel (recommended)
vercel
```

Workbook stays in repo (committed). `.env.example` documents optional config.

## Calibration health

See `OPEN_QUESTIONS.md` for known calibration deltas vs analyst anchors. Most are documented design choices (e.g., model FY26 SK Hynix OP runs +53% vs 1Q26 annualized to capture cycle build through year).

## Sources

- D.A. Davidson Apr 28 2026 — "Long Live the Memory" (MU PT $1,000)
- Melius Apr 27 2026 (MU PT $700; bit-trade-ratio framework)
- UBS Apr 23 2026 (SK Hynix Key Call; PT KRW1,800k)
- Bernstein Apr 23 2026 (SK Hynix OP framework; PT KRW1,150k)
- HSBC Apr 20 2026 (MU NTM P/B; PT $750)
- JPM Apr 24 2026 (SK Hynix 1Q26 update; CoWoS allocation)
- Bernstein Korea export tracker Apr 21 2026
- Sandisk G3.5 capacity guidance (CY27 75-100 EB)

See `PHASE_REPORTS.md` for build history per phase.
