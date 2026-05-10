"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppStore } from "@/lib/store";
import { computeEV } from "@/lib/ev";
import { CURRENT_PRICES } from "@/data/constants";

export function EVCard() {
  const overrides = useAppStore((s) => s.overrides);
  const confidence = useAppStore((s) => s.confidence);
  const setConfidence = useAppStore((s) => s.setConfidence);

  const ev = useMemo(
    () => computeEV(confidence, overrides),
    [confidence, overrides],
  );

  const total = Object.values(confidence).reduce((s, v) => s + (v ?? 0), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Expected-Value PT (probability-weighted across 10 scenarios)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="border rounded-md p-3 bg-muted/40">
            <div className="text-xs text-muted-foreground">MU EV PT</div>
            <div className="text-2xl font-bold">${ev.muEV.toFixed(0)}</div>
            <div className="text-[11px] text-muted-foreground">
              vs ${CURRENT_PRICES.MU_USD} = {((ev.muEV / CURRENT_PRICES.MU_USD - 1) * 100).toFixed(0)}% upside
            </div>
          </div>
          <div className="border rounded-md p-3 bg-muted/40">
            <div className="text-xs text-muted-foreground">SK Hynix EV PT</div>
            <div className="text-2xl font-bold">
              KRW{(ev.skEV / 1_000_000).toFixed(2)}M
            </div>
            <div className="text-[11px] text-muted-foreground">
              vs KRW{(CURRENT_PRICES.SK_HYNIX_KRW / 1000).toFixed(0)}k = {((ev.skEV / CURRENT_PRICES.SK_HYNIX_KRW - 1) * 100).toFixed(0)}% upside
            </div>
          </div>
        </div>
        <div className="text-[11px] text-muted-foreground mb-2">
          Confidence weights ({total}% total):
        </div>
        <div className="space-y-1.5">
          {(Object.keys(ev.muByScenario) as (keyof typeof ev.muByScenario)[]).map((s) => (
            <div key={s} className="flex items-center gap-2 text-xs">
              <div className="w-44 truncate font-mono">{s}</div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={confidence[s] ?? 0}
                onChange={(e) => setConfidence(s, Number(e.target.value))}
                className="flex-1"
              />
              <div className="w-10 text-right font-mono">
                {(confidence[s] ?? 0).toFixed(0)}%
              </div>
              <div className="w-20 text-right font-mono text-muted-foreground">
                ${ev.muByScenario[s].toFixed(0)}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
