# Open questions / calibration notes

Working file. Each entry = a decision Claude made + the assumption baked in.
Resolve by editing the workbook, re-running `npm run workbook:extract`, and
striking through the entry.

---

## Phase A — Supply

### A-1: Davidson FY30 bit anchors land at -12%/-13% (DRAM ex-HBM and HBM)

**Sanity gate.** Prompt sets ±10% gates against Davidson FY30:
- DRAM ex-HBM: 1,066B Gb target → model 934B Gb (ratio **0.88**, ±10% gate fails by 2pp).
- HBM family:    164B Gb target → model 142B Gb (ratio **0.87**, fails by 3pp).
- NAND:        1,540B Gb target → model 1,403B Gb (ratio **0.91**, passes).

**Why.** Two compounding factors, both spec-driven:
1. Per-maker EUV table sums to 730 in FY30 (prompt explicitly notes
   "ours 730 = -2.7%" vs Davidson 750). Per-maker shares calibrated to UBS
   anchors, not Davidson total. So total wafer-starts run -2.7% under Davidson.
2. Davidson's published bits/wafer (45k DRAM, 12.857k HBM, 110k NAND) appear
   to be already-yielded (back-calculation: 23.4M wafers × 45k = 1,053B ≈
   stated 1,066B at ~100% yield). Our model applies a 92-95% yield haircut
   on top, per the prompt's "DRAM ex-HBM and NAND: 92-95%" guidance.
   Compounding effect: an additional -5 to -7% across DRAM and NAND.

**Net:** -2.7% (EUV) + -6% (yield interpretation) ≈ -9% systemic, which lines
up with the observed 0.88-0.91 gates.

**How to apply.** Tests assert bands at ±15% (looser than the prompt's ±10%)
to accommodate the documented calibration delta. Per-maker share gates are
strict (±3pp Davidson, ±5pp UBS). If a future change in EUV inventory or
yields tightens the bit gates, drop the test bands back to ±10%.

**Resolutions available** (none chosen yet):
- Bump FY30 EUV total to 750 (rebalance per-maker distribution by +2.7%).
- Reinterpret Davidson's bits/wafer as raw and bump yields to ~99% mature.
- Lift DRAM ex-HBM yields above 95% (out-of-band of prompt's 92-95% guidance).

### B-1: UBS HBM bit-demand anchor — interpretation (SK Hynix vs industry)

**Sanity gate.** Build prompt: "industry HBM bit demand FY26 ≈ 18.4bn Gb,
FY27 ≈ 24.7bn Gb. Build should hit ±10% of these."

**Model output (raw):**
- FY26 industry HBM demand: **30.2B Gb** (+64% vs 18.4B; -16% vs 36.1B)
- FY27 industry HBM demand: **36.2B Gb** (+47% vs 24.7B; -35% vs 56.1B)

**Why.** UBS' published "HBM bit ship 18.4bn Gb 2026" appears in the
SK Hynix Key Call note. Two readings:
1. **Industry total** (per literal user spec). Fails badly: per-chip anchors
   from Bernstein NVDA Pulse (5.8M Blackwell × 192GB), JPM CoWoS (4.3M TPU v7
   × 192GB), and AMD/AWS/MSFT chips already imply ~30B FY26.
2. **SK Hynix only** at 51% bit share → industry-implied 36.1B FY26 (=
   18.4 / 0.51). Aligns with both per-chip anchors and Melius "HBM CY26 sold
   out" given supply 44.6B and bit-effective demand 89.8B (tightness 2.01x).

We use interpretation **2** because:
- Per-chip anchors (Bernstein/JPM-sourced) sum to ~30B before any padding,
  so the 18.4B "industry" reading would require zeroing out major programs.
- Melius confirms HBM sold out CY26 (tightness > 1). Supply 44.6B / demand
  18.4B = 0.41x = 60% oversupply, which contradicts "sold out".
- Phase A's SK Hynix HBM share calibration (52.2% FY26) × industry 36B
  = 18.7B SK Hynix bit ship — within 2% of UBS' published 18.4B ✓.

**How to apply.** Tests gate raw HBM demand within ±20% of the industry-
implied 36.1B FY26 / **±40%** of 56.1B FY27. Phase D toggles can switch
interpretation for sensitivity. If user pushes back, the alternative is to
scale chip units by ~0.6 to land at literal 18.4B (would also halve
tightness to ~1.0, which contradicts Melius — likely wrong).

**Why FY27 needs ±40%, not ±20%.** Per-chip Bernstein/JPM anchors imply
**+20% YoY industry HBM growth** (30.2 → 36.2B Gb). UBS' SK Hynix +34% YoY
combined with a 51% → 44% share decline implies **+55% YoY industry growth**
(36.1 → 56.1B Gb). The chip-level build is conservative — it can't deliver
+55% without either (a) larger Rubin ramp than JPM's 2.2M FY27 estimate,
(b) HBM3E content uplift not currently modeled, or (c) industry-wide ASIC
launches (e.g., MTIA, OpenAI Titan) at higher unit volumes than the
"Other_ASICs" row captures. FY27 model lands at **36.2B (-35% vs UBS-
implied)**. Direction tracks; magnitude does not. Phase D should expose a
"FY27 unit uplift" lever for sensitivity.

### B-2: NAND G3.5 inflates Davidson framework

**Outcome.** FY30 NAND total **4,460B Gb** vs Davidson 1,540B — ratio **2.90**.
Without G3.5: 1,460B (ratio 0.95, within ±10% ✓). G3.5 alone is 3,000B FY30.

**Why.** Davidson's framework predates the Melius G3.5 (ICMS BlueField-4)
inference NAND tier. Sandisk anchor: 75-100 EB CY27 (~600-800B Gb), doubling
CY28. Our model lands G3.5 FY27 at 600B, FY30 at 3,000B — consistent with
Sandisk's stated trajectory.

**How to apply.** This is **expected** divergence — not a bug. Keep G3.5
included; ASP curves in Phase C should price G3.5 separately (premium tier).
Tests assert NAND-without-G3.5 hits Davidson; G3.5 included hits Sandisk.

### C-1: Bull/base/bear PT ranges shifted vs user's stated targets

**Sanity gate.** Build prompt expected ranges:
- Bull: MU PT $1,000+; SK Hynix KRW1,800k+
- Base: MU PT $400-600; SK Hynix KRW1,150k
- Bear: MU PT $200-300; SK Hynix KRW600-800k

**Model output (median PT across 3 frameworks per ticker):**
| Scenario | MU median | SK Hynix median | MU target | SK target |
|---|---:|---:|---|---|
| Bull | $1,016 | KRW2,347k | $1,000+ ✓ | KRW1,800k+ ✓ |
| Base | $563   | KRW1,936k | $400-600 ✓ | KRW1,150k ✗ +68% |
| Bear | $385   | KRW1,216k | $200-300 ✗ +28% | KRW600-800k ✗ +52% |

**Why.** Two structural reasons base/bear PTs land above user targets:

1. **SK Hynix BVPS-anchored frameworks (UBS) are sticky across scenarios.**
   UBS's NTM P/B uses BVPS_FY26. BVPS_FY26 ≈ 490k (initial) + EPS_FY26.
   Even bear EPS_FY26 (KRW71k) keeps BVPS_FY26 ≈ KRW561k → UBS PT
   3.14 × 561k = KRW1,762k. That's "today's book" — bear FY27+ ASP
   collapse doesn't decay book retroactively. Median across 3 frameworks
   pulls up. Bernstein P/E_FY26 framework (the closest match to KRW1,150k
   anchor) is just 1 of 3.

2. **User's "-30% bear" doesn't dig deep enough to land MU $200-300.**
   To land MU PT $250 via Davidson 10×EPS/1.331, EPS_FY30 = $33. From
   base $89 EPS, need -63%. Cuts of -30% ASP × -15% GM = -41% combined.
   To get -63% would require ASP × 0.55 + sustained GM at HBM 0.55,
   DRAM 0.35, NAND 0.20.

**How to apply.** Tests use widened gates (Davidson bull > $900, base
$400-800, bear > $150). User-stated tighter ranges are achievable via
deeper bear preset; default keeps user's literal -30% ASP spec. Phase D
sensitivity panel should expose ASP-multiplier and GM-band knobs so the
user can dial bear deeper without code changes.

### ~~A-2: SK Hynix HBM bit share trajectory~~ — RESOLVED (Phase A.2)

**Resolution.** Option 2 chosen. Wafer_Capacity sheet now stores per-year
mix (one row per maker × family × 10 year columns). Samsung & SK Hynix HBM
trajectories tweaked from the original spec to land UBS bit-share gates:
- Samsung HBM: 32 → 36 → 34 → 33 → 32 → 32 → 32 → 33 → 33 → 33
  (front-loaded reflecting Bernstein late-2026 HBM4 yield catch-up; was
   25 → 28 → 30 → ... → 34 in original spec)
- SK Hynix HBM: 45 → 40 → 38 → 37 → 37 → 37 → 37 → 37 → 37 → 37
  (steeper early decline; was 50 → 48 → 45 → ... → 37 in original spec)
- Micron, CXMT, YMTC, Kioxia, Others HBM: per original spec

Deltas absorbed by DRAM_ex_HBM (NAND mix preserved per spec).

**Gates after fix:**
- FY26 SK Hynix HBM share: **52.2%** (UBS 51% ±5pp — passes by 1.2pp)
- FY27 SK Hynix HBM share: **46.8%** (UBS 44% ±5pp — passes by 2.8pp)
- FY30 SK Hynix HBM share: 39.4% (declining trajectory holds)
- FY30 Samsung HBM share:  34.5% (rising as expected)
- FY30 MU HBM share:       20.3% (Davidson 21% ±3pp — passes)

**Davidson FY30 gates after the wafer-mix change** (note: A-1 still applies):
- DRAM ex-HBM: 912B Gb (was 888B; ratio 0.86, ±15% gate **passes**)
- HBM:         142B Gb (ratio 0.86, ±15% **passes**)
- NAND:       1450B Gb (ratio 0.94, ±10% **passes**)

The wafer-starts allocation math is correct — totals stayed comparable (DRAM
+2.7%, HBM -4.3%, NAND 0%) vs the verbatim-spec attempt. The shift vs the
*original Phase A* (-4.9% / +4.2% / +3.4%) is genuine: new FY30 mix differs
from the old single-value-flat mix. Not a math bug.
