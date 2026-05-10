# Usage Guide

## Daily workflow

1. **Pick a scenario.** Top toolbar — 10 buttons (3 bull / 2 base / 5 bear). Each shows thesis below the buttons when active.
2. **Look at Valuation tab** for framework-by-framework PT. Cross-scenario comparison at the bottom.
3. **Tweak Sensitivity sliders** (bottom right) to dial HBM ASP haircut, DRAM haircut, GM compression, or FY27 HBM units uplift.
4. **Generate a memo** — Memo tab → Copy Markdown. Paste into IC notes / email / Notion.

## Updating for a new earnings print

1. Open `lib/earnings.ts` and add a new entry to `EARNINGS_PRINTS`.
2. Reality Check table on Calibration tab auto-recomputes.
3. If model-vs-actual delta >10%, surface in `OPEN_QUESTIONS.md` and consider scenario tweaks.

## Adding a new scenario

1. Add a new transform function in `data/presets.ts`.
2. Register in `SCENARIOS` map and add to `ScenarioId` union in `lib/types.ts`.
3. Add metadata to `SCENARIO_CARDS` (title / cluster / thesis / mechanism / anchors / watchFor).
4. Add to `SCENARIO_THESIS` for toolbar tooltip.
5. Add a `Bear-X / Bull-X` button label to `ScenarioToolbar`.
6. Add a band test to `tests/phase-f.test.ts`.

## Tweaking workbook assumptions

1. Edit `workbook.xlsx` directly (Excel / Numbers / LibreOffice).
2. Run `npm run workbook:extract` to regenerate `data/defaults.ts`.
3. App reloads with new defaults.

## Sharing with your team

- **Snapshot** (Collab tab): saves current state under a name. Loadable later.
- **Share Link**: copies a URL with state encoded in fragment. Recipient opens → app loads with that state.
- **Memo**: Markdown export. Copies to clipboard or downloads as `.md`.
- **PDF**: 4-page landscape deck. Click Export PDF in toolbar.
- **XLSX**: 9-sheet workbook with Summary / P&L / Sensitivity / Inputs + 5 scenario sheets. Click Export XLSX.

## Running Monte Carlo

1. Monte Carlo tab → pick iterations (100/1000/5000/10000) → Run simulation.
2. Output: MU/SK Hynix histograms, scatter plot with correlation, P(MU>$X) probabilities.
3. Default distributions in `lib/montecarlo.ts → DEFAULT_DISTRIBUTIONS`. Edit to change stress profile.

## Stress testing

Monte Carlo tab → Stress Test Generator card. 8 pre-canned single-shock simulators (NVDA Rubin cut, Samsung HBM4 win, etc.). Click any → before-vs-after PT delta shown.

## Calibration health

Calibration tab shows model-vs-reality across 6 anchors. Health score = % in green band (≤5% delta). Aim ≥70% under base scenario.
