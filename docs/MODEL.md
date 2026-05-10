# Memory Cycle Model — Methodology

## EUV-up framework (Davidson)

Industry capacity is bottoms-up from EUV machine count:

```
EUV machines × wafers/machine = wafer-starts/year
wafer-starts × mix% = wafer-starts per product family (DRAM/HBM/NAND)
wafer-starts × bits/wafer × yield = bit production (Gb)
```

EUV per GW = 3.5 (Davidson). Wafers per GW per year = 233,600. Davidson FY30 anchor: 750 industry EUV machines.

## Bit-trade-ratio (Melius)

HBM consumes more wafer area than its bit count would suggest because of stacking + base die. Bit-effective demand = raw demand × wafer-area multiplier:

| Gen | Multiplier |
|---|---:|
| HBM3  | 2.5× |
| HBM3E | 3.0× |
| HBM4  | 3.5× |
| HBM4E | 4.3× |
| HBM5  | 5.0× |

Tightness = bit-effective demand / supply on HBM family. >1 → sold out.

## ASP elasticity

DRAM ex-HBM and NAND tightness-driven via piecewise linear elasticity:
- DRAM ex-HBM: tightness 1.0 → $1.04/Gb (Davidson FY30 anchor); 1.2 → +180% (Bernstein CY26 +2.8x)
- NAND: tightness 1.0 → $0.0275/Gb; 1.2 → +250%

HBM is LTA-driven (Bernstein/JPM): per-gen ASP path stored directly in workbook.

## Valuation frameworks

| Framework | Formula | Anchor |
|---|---|---|
| Davidson PE_FY30 | 10 × EPS_FY30 / 1.331 (3yr disc 10%) | MU $1,000 |
| Melius PE_FY28 | 6.5 × EPS_FY28 | MU $700 |
| HSBC P/B NTM | 3.0 × avg(BVPS_FY27, BVPS_FY28) | MU $750 |
| UBS P/B NTM | 3.14 × BVPS_FY26 | SK Hynix KRW1,800k |
| Bernstein PE_FY26 | 14 × EPS_FY26 | SK Hynix KRW1,150k |
| Bottoms-up PE_FY27 | 12 × EPS_FY27 | mid-cycle |

PE multiplier compression layered as scenario lever (Phase F): bears apply ×0.4-0.8 to each framework.

## Per-maker P&L

```
Revenue = sum(bits_sold × ASP × FX_to_native) per product
GM_weighted = sum(rev_p × gm_family(p)) / total_rev
GP = revenue × GM_weighted
OpEx = revenue × opex_pct (MU 7%, SK Hynix 8%, Samsung 12%)
OP = GP − OpEx
NI = OP × (1 − tax_rate) (MU 15%, SK Hynix 22%, Samsung 18%)
EPS = NI / diluted_shares
BVPS_t+1 = BVPS_t + EPS_t (100% retention assumption)
```

## Open calibration items

See `../OPEN_QUESTIONS.md` for documented deltas vs analyst anchors. Notable:
- A-1: Davidson FY30 bit anchors -12%/-13% (730 EUV vs 750 + yield interpretation)
- B-1: UBS HBM 18.4B treated as SK-Hynix-only at 51% share
- C-1: Bear PT ranges shifted; Phase F PE compression closes most of the gap (5/5 bears in band)
