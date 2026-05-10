"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { generateMemo } from "@/lib/memo";

export function MemoPanel() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [ticker, setTicker] = useState<"MU" | "SK_Hynix">("MU");

  const memo = useMemo(
    () => generateMemo(ticker, scenario, overrides),
    [ticker, scenario, overrides],
  );

  function copyMD() {
    navigator.clipboard.writeText(memo);
  }

  function downloadMD() {
    const blob = new Blob([memo], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `memo-${ticker}-${scenario}-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function emailDigest() {
    const subject = `Memory Cycle Update ${new Date().toISOString().slice(0, 10)} — ${ticker} ${scenario}`;
    const body = encodeURIComponent(
      memo.slice(0, 4000) + "\n\n[Truncated; full memo in Memo tab]",
    );
    const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${body}`;
    window.location.href = mailto;
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Auto-generated investment memo</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs text-muted-foreground">Ticker:</span>
            {(["MU", "SK_Hynix"] as const).map((t) => (
              <Button
                key={t} size="sm" variant={ticker === t ? "default" : "outline"}
                onClick={() => setTicker(t)} className="h-6 text-xs px-2"
              >
                {t}
              </Button>
            ))}
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="outline" onClick={copyMD}>Copy Markdown</Button>
              <Button size="sm" variant="outline" onClick={downloadMD}>Download .md</Button>
              <Button size="sm" variant="outline" onClick={emailDigest}>Email digest</Button>
            </div>
          </div>
          <pre className="bg-muted/40 border rounded p-3 text-xs whitespace-pre-wrap max-h-[600px] overflow-y-auto">
            {memo}
          </pre>
          <p className="text-[11px] text-muted-foreground mt-2">
            Memo regenerates live as you edit scenario / sliders. Markdown
            renders directly in any client (GitHub, email, Notion).
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
