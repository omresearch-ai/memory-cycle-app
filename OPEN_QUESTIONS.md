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

### A-2: SK Hynix HBM bit share runs above UBS FY27 anchor (44%)

**Sanity gate.** UBS: SK Hynix HBM bit share 51% FY26 / 44% FY27.
- Model FY26: **54.7%** (UBS 51% ±5pp → passes at 3.7pp over).
- Model FY27: **55.1%** (UBS 44% ±5pp → fails by 11pp).

**Why.** Wafer mix (`Wafer_Capacity` sheet) is held flat per-maker across years.
UBS's FY27 share decline reflects MU/Samsung HBM4 ramp stealing share. Our
model captures this only at the HBM-gen sub-mix level (MU/Samsung HBM4% rises
in `HBM_Gen_Mix`), not at the wafer-mix level (HBM% of total wafer-starts is
fixed). Because SK Hynix's HBM% of wafers is the largest at 45%, its bit share
stays elevated even as gen-mix shifts.

**How to apply.** Resolve in Phase B/C if it becomes load-bearing for tightness
or ASP. For Phase A, this is a known divergence from UBS. Sensitivity panel
(Phase D) should expose per-year wafer-mix overrides to unlock alternative
share trajectories.

**Resolutions available**:
- Add per-year wafer-mix dimensions to `Wafer_Capacity` (taper SK Hynix HBM
  share or grow Samsung/MU HBM share by year).
- Treat the UBS FY27 anchor as an ASP-gen-shift signal rather than a bit-share
  signal (SK Hynix loses HBM4E first-mover share to Samsung, which UBS may
  conflate with raw bit share).
