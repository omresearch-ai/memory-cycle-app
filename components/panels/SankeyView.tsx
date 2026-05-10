"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { runModel } from "@/lib/model";
import { buildInputs } from "@/lib/store";
import { MAKERS, YEARS, HBM_GENS, type Year } from "@/data/constants";

// Phase N3 — Sankey EUV → Wafers → Bits → Revenue → Maker.
// Pure SVG implementation (no d3-sankey dep). 5-column flow with hover
// highlight via React state.

interface SankeyNode { id: string; col: number; row: number; label: string; value: number; }
interface SankeyLink { source: string; target: string; value: number; }

function buildSankey(
  scenario: import("@/lib/types").ScenarioId,
  year: Year,
  showOnlyMuSk: boolean,
  overrides: import("@/lib/store").UIOverrides,
): { nodes: SankeyNode[]; links: SankeyLink[] } {
  const out = runModel(buildInputs(scenario, overrides));
  const visibleMakers = showOnlyMuSk
    ? (["Micron", "SK_Hynix", "Others_Aggregate"] as const)
    : MAKERS;

  const nodes: SankeyNode[] = [];
  const links: SankeyLink[] = [];

  // Helper: compute aggregate "Others" if filtering.
  function makerValue(m: string, get: (mk: import("@/data/constants").Maker) => number) {
    if (m === "Others_Aggregate") {
      let total = 0;
      for (const mk of MAKERS) {
        if (mk !== "Micron" && mk !== "SK_Hynix") total += get(mk);
      }
      return total;
    }
    return get(m as import("@/data/constants").Maker);
  }

  // L1: EUV machines per maker
  for (let i = 0; i < visibleMakers.length; i++) {
    const m = visibleMakers[i];
    nodes.push({
      id: `L1-${m}`,
      col: 0, row: i,
      label: m === "Others_Aggregate" ? "Others (agg)" : m,
      value: makerValue(m, (mk) => out.supply.waferStartsByMaker[mk][year]),
    });
  }

  // L2: Wafer starts by family
  const families = ["DRAM_ex_HBM", "HBM", "NAND"] as const;
  families.forEach((f, i) => {
    nodes.push({ id: `L2-${f}`, col: 1, row: i, label: f, value: 0 });
  });

  // L1 → L2 links
  for (const m of visibleMakers) {
    for (const f of families) {
      const wafers = makerValue(m, (mk) => {
        const totalWafers = out.supply.waferStartsByMaker[mk][year];
        const mix = (mk === "Micron" || mk === "SK_Hynix" || mk === "Samsung" ||
                     mk === "CXMT" || mk === "YMTC" || mk === "Kioxia_Sandisk" ||
                     mk === "Others") ? out.supply.outputByMakerByProduct[mk] : null;
        if (!mix) return 0;
        // Sum bits across all gen of that family. Use rough proxy: total wafer
        // starts × family mix proportion. Approximation OK for visual.
        let famBits = 0;
        if (f === "HBM") {
          for (const g of HBM_GENS) famBits += mix[g][year];
        } else {
          famBits = mix[f][year];
        }
        const totalBits = mix.DRAM_ex_HBM[year] + mix.NAND[year] +
          HBM_GENS.reduce((s, g) => s + mix[g][year], 0);
        if (totalBits === 0) return 0;
        return totalWafers * (famBits / totalBits);
      });
      if (wafers > 0) {
        links.push({ source: `L1-${m}`, target: `L2-${f}`, value: wafers });
        const fNode = nodes.find((n) => n.id === `L2-${f}`)!;
        fNode.value += wafers;
      }
    }
  }

  // L3: Bits per family
  families.forEach((f, i) => {
    let famBits = 0;
    if (f === "HBM") {
      for (const g of HBM_GENS) famBits += out.supply.industryTotals[g][year];
    } else {
      famBits = out.supply.industryTotals[f][year];
    }
    nodes.push({ id: `L3-${f}`, col: 2, row: i, label: `${f} bits`, value: famBits });
    links.push({ source: `L2-${f}`, target: `L3-${f}`, value: famBits });
  });

  // L4: Revenue per visible maker (USD M, native FX-adjusted to USD via existing block.revenueTotal which is native; convert SK to USD via 1440)
  const fx = (mk: string) => mk === "SK_Hynix" || mk === "Samsung" ? 1 / 1440 : 1;
  for (let i = 0; i < visibleMakers.length; i++) {
    const m = visibleMakers[i];
    const rev = makerValue(m, (mk) => {
      const block = out.pnl.perMaker[mk];
      return block.revenueTotal[year] * fx(mk);
    });
    nodes.push({
      id: `L4-${m}`,
      col: 3, row: i,
      label: `${m === "Others_Aggregate" ? "Others" : m} rev`,
      value: rev,
    });
    // L3 → L4: split each family's bits to maker by share. Simplification:
    // each maker gets value proportional to its rev share of each family.
    for (const f of families) {
      const fNode = nodes.find((n) => n.id === `L3-${f}`)!;
      // Per-maker family revenue contribution
      const makerFamRev = makerValue(m, (mk) => {
        const block = out.pnl.perMaker[mk];
        if (f === "HBM") {
          return HBM_GENS.reduce((s, g) => s + block.revenueByProduct[g][year], 0) * fx(mk);
        }
        return block.revenueByProduct[f][year] * fx(mk);
      });
      if (makerFamRev > 0) {
        links.push({ source: `L3-${f}`, target: `L4-${m}`, value: makerFamRev });
        void fNode;
      }
    }
  }

  // L5: Net income per maker (just MU + SK get NI nodes; others aggregated)
  for (let i = 0; i < visibleMakers.length; i++) {
    const m = visibleMakers[i];
    const ni = makerValue(m, (mk) => {
      const block = out.pnl.perMaker[mk];
      return block.netIncome[year] * fx(mk);
    });
    nodes.push({
      id: `L5-${m}`,
      col: 4, row: i,
      label: `${m === "Others_Aggregate" ? "Others" : m} NI`,
      value: Math.max(0, ni),
    });
    if (ni > 0) {
      links.push({ source: `L4-${m}`, target: `L5-${m}`, value: ni });
    }
  }

  return { nodes, links };
}

const COLORS = [
  "#3b82f6", "#a855f7", "#10b981", "#ef4444", "#f59e0b",
  "#06b6d4", "#84cc16", "#ec4899",
];

export function SankeyView() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [year, setYear] = useState<Year>(2030);
  const [showOnlyMuSk, setShowOnlyMuSk] = useState(false);
  const [hoverNode, setHoverNode] = useState<string | null>(null);

  const { nodes, links } = useMemo(
    () => buildSankey(scenario, year, showOnlyMuSk, overrides),
    [scenario, year, showOnlyMuSk, overrides],
  );

  const W = 900, H = 360;
  const colW = W / 5;
  const nodeW = 18;

  // Layout: position each node vertically by row index within its column;
  // height proportional to max value in that column.
  const colMax = [0, 0, 0, 0, 0];
  for (const n of nodes) colMax[n.col] = Math.max(colMax[n.col], n.value);
  function nodeY(n: SankeyNode): number {
    return 20 + (n.row * (H - 40)) / Math.max(1, nodes.filter((x) => x.col === n.col).length);
  }
  function nodeH(n: SankeyNode): number {
    if (colMax[n.col] === 0) return 8;
    const ratio = n.value / colMax[n.col];
    const slots = nodes.filter((x) => x.col === n.col).length;
    return Math.max(8, ((H - 40) / slots) * ratio * 0.9);
  }
  function nodeX(n: SankeyNode): number {
    return n.col * colW + 10;
  }

  function findNode(id: string): SankeyNode | undefined {
    return nodes.find((n) => n.id === id);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Sankey — EUV → Wafers → Bits → Revenue → NI ({year})
          <span className="ml-2 text-[10px] uppercase font-mono text-muted-foreground">
            FY{year} • {scenario}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 mb-3 text-xs">
          <span className="text-muted-foreground">Year:</span>
          <select
            className="border rounded px-2 py-1 text-xs"
            value={year}
            onChange={(e) => setYear(Number(e.target.value) as Year)}
          >
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={showOnlyMuSk}
              onChange={(e) => setShowOnlyMuSk(e.target.checked)}
            />
            <span>MU + SK Hynix only (collapse others)</span>
          </label>
        </div>
        <svg width={W} height={H} className="border rounded bg-muted/10">
          {/* Links */}
          {links.map((link, i) => {
            const s = findNode(link.source);
            const t = findNode(link.target);
            if (!s || !t) return null;
            const sx = nodeX(s) + nodeW;
            const sy = nodeY(s) + nodeH(s) / 2;
            const tx = nodeX(t);
            const ty = nodeY(t) + nodeH(t) / 2;
            const mx = (sx + tx) / 2;
            const path = `M${sx},${sy} C${mx},${sy} ${mx},${ty} ${tx},${ty}`;
            const highlighted = hoverNode === s.id || hoverNode === t.id;
            const w = Math.max(1, Math.min(20, (link.value / Math.max(1, colMax[s.col])) * 30));
            return (
              <path
                key={i}
                d={path}
                stroke={COLORS[s.col % COLORS.length]}
                strokeWidth={w}
                fill="none"
                opacity={hoverNode === null ? 0.35 : highlighted ? 0.8 : 0.1}
              />
            );
          })}
          {/* Nodes */}
          {nodes.map((n) => (
            <g key={n.id}
               onMouseEnter={() => setHoverNode(n.id)}
               onMouseLeave={() => setHoverNode(null)}
               style={{ cursor: "pointer" }}>
              <rect
                x={nodeX(n)} y={nodeY(n)}
                width={nodeW} height={nodeH(n)}
                fill={COLORS[n.col % COLORS.length]}
                opacity={hoverNode === null ? 1 : hoverNode === n.id ? 1 : 0.5}
              />
              <text
                x={nodeX(n) + (n.col === 4 ? -3 : nodeW + 3)}
                y={nodeY(n) + nodeH(n) / 2 + 3}
                fontSize={9}
                textAnchor={n.col === 4 ? "end" : "start"}
                fill="currentColor"
              >
                {n.label}
              </text>
            </g>
          ))}
        </svg>
        <p className="text-[11px] text-muted-foreground mt-2">
          Hover any node to highlight upstream / downstream flows. L1 EUV
          machines → L2 wafer-starts by family → L3 industry bits →
          L4 maker revenue (USD-converted) → L5 net income. NI &lt; 0
          collapses to zero-width.
        </p>
      </CardContent>
    </Card>
  );
}
