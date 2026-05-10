"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useAppStore } from "@/lib/store";
import {
  listTrackers, saveTracker, isStale,
  generateSuggestions, type MonthlyTracker, type Suggestion,
} from "@/lib/trackers";
import { appendAudit } from "@/lib/collab";

export function TrackersPanel() {
  const overrides = useAppStore((s) => s.overrides);
  const scenario = useAppStore((s) => s.scenario);
  const setHbmAspHaircut = useAppStore((s) => s.setHbmAspHaircut);
  const setDramAspHaircut = useAppStore((s) => s.setDramAspHaircut);
  const setFy27HbmUnitsUplift = useAppStore((s) => s.setFy27HbmUnitsUplift);
  const [trackers, setTrackers] = useState<MonthlyTracker[]>(listTrackers());
  const [suggestions, setSuggestions] = useState<Suggestion[]>(
    generateSuggestions(listTrackers()),
  );
  void overrides;

  function updateValue(id: string, field: keyof MonthlyTracker, value: string) {
    const t = trackers.find((x) => x.id === id);
    if (!t) return;
    const updated = { ...t, [field]: field === "latestValue" || field === "yoyPct" ? Number(value) : value };
    saveTracker(updated);
    setTrackers(listTrackers());
    setSuggestions(generateSuggestions(listTrackers()));
  }

  function acceptSuggestion(s: Suggestion) {
    if (s.override === "fy27HbmUnitsUplift") setFy27HbmUnitsUplift(s.proposedValue);
    if (s.override === "dramAspHaircut") setDramAspHaircut(s.proposedValue);
    if (s.override === "hbmAspHaircut") setHbmAspHaircut(s.proposedValue);
    appendAudit(
      "tracker-suggestion-accepted",
      `${s.trackerId}: ${s.override} → ${s.proposedValue.toFixed(2)}`,
      scenario,
    );
    setSuggestions(suggestions.filter((x) => x !== s));
  }

  function rejectSuggestion(s: Suggestion) {
    appendAudit("tracker-suggestion-rejected", `${s.trackerId}`, scenario);
    setSuggestions(suggestions.filter((x) => x !== s));
  }

  return (
    <div className="space-y-4">
      {suggestions.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/40">
          <CardHeader>
            <CardTitle className="text-amber-900">
              Auto-Refresh Suggestions ({suggestions.length}) — review before accepting
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {suggestions.map((s, i) => (
                <div key={i} className="flex items-start gap-2 text-xs border rounded p-2 bg-white">
                  <div className="flex-1">
                    <div className="font-mono">{s.reasoning}</div>
                    <div className="text-[10px] text-muted-foreground mt-1">
                      Will set <code>{s.override}</code> = {s.proposedValue.toFixed(3)}
                    </div>
                  </div>
                  <Button size="sm" onClick={() => acceptSuggestion(s)} className="h-6 text-xs px-2">Accept</Button>
                  <Button size="sm" variant="outline" onClick={() => rejectSuggestion(s)} className="h-6 text-xs px-2">Reject</Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Monthly / Weekly Trackers</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tracker</TableHead>
                <TableHead>Freq</TableHead>
                <TableHead className="text-right">Latest</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">YoY %</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Mapped to</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trackers.map((t) => (
                <TableRow key={t.id} className={isStale(t) ? "bg-amber-50" : ""}>
                  <TableCell className="font-mono text-xs">{t.name}</TableCell>
                  <TableCell className="text-xs">{t.frequency}</TableCell>
                  <TableCell className="text-right">
                    <input
                      type="number"
                      step="0.01"
                      value={t.latestValue}
                      onChange={(e) => updateValue(t.id, "latestValue", e.target.value)}
                      className="w-16 text-right border rounded px-1 text-xs"
                    />
                    <span className="text-[10px] text-muted-foreground ml-1">{t.unit}</span>
                  </TableCell>
                  <TableCell>
                    <input
                      type="date"
                      value={t.lastUpdated}
                      onChange={(e) => updateValue(t.id, "lastUpdated", e.target.value)}
                      className="border rounded px-1 text-xs"
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <input
                      type="number"
                      step="0.01"
                      value={t.yoyPct ?? 0}
                      onChange={(e) => updateValue(t.id, "yoyPct", e.target.value)}
                      className="w-14 text-right border rounded px-1 text-xs"
                    />
                  </TableCell>
                  <TableCell className="text-[10px] text-muted-foreground">{t.source}</TableCell>
                  <TableCell className="text-[10px]">{t.mappedNode}</TableCell>
                  <TableCell className="text-xs">
                    {isStale(t) ? <span className="text-amber-700">stale</span> : <span className="text-emerald-700">fresh</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-[11px] text-muted-foreground mt-3">
            Stale-detection: yellow if not updated within frequency × 1.5
            (weekly: 11 days; monthly: 45 days; quarterly: 135 days). Edit
            any cell → suggestions auto-regenerate.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
