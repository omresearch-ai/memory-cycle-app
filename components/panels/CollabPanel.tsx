"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import {
  addComment, getIdentity, setIdentity,
  listComments, listSnapshots, listAudit,
  resolveComment, saveSnapshot, deleteSnapshot,
  encodeShareLink, type Identity, type Comment, type Snapshot,
} from "@/lib/collab";

export function CollabPanel() {
  const scenario = useAppStore((s) => s.scenario);
  const overrides = useAppStore((s) => s.overrides);
  const [identity, setLocalIdentity] = useState<Identity | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [audit, setAudit] = useState(listAudit().slice().reverse());
  const [newComment, setNewComment] = useState("");
  const [snapName, setSnapName] = useState("");
  const [snapThesis, setSnapThesis] = useState("");

  useEffect(() => {
    setLocalIdentity(getIdentity());
    setComments(listComments());
    setSnapshots(listSnapshots());
    setAudit(listAudit().slice().reverse());
  }, []);

  function refresh() {
    setComments(listComments());
    setSnapshots(listSnapshots());
    setAudit(listAudit().slice().reverse());
  }

  function handleSetName() {
    const name = window.prompt("Your name (your team will see this on comments):");
    if (!name) return;
    setLocalIdentity(setIdentity(name.trim()));
  }

  function handleAddComment() {
    if (!newComment.trim()) return;
    addComment(`scenario:${scenario}`, newComment.trim());
    setNewComment("");
    refresh();
  }

  function handleSaveSnapshot() {
    if (!snapName.trim()) return;
    saveSnapshot(snapName.trim(), snapThesis.trim(), scenario, overrides);
    setSnapName("");
    setSnapThesis("");
    refresh();
  }

  function handleShareLink() {
    try {
      const url = encodeShareLink(scenario, overrides, "");
      navigator.clipboard.writeText(url);
      alert("Shareable link copied to clipboard:\n\n" + url);
    } catch (e) {
      alert(`Share failed: ${(e as Error).message}`);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Identity</CardTitle>
        </CardHeader>
        <CardContent>
          {identity ? (
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-full text-white text-xs flex items-center justify-center font-bold"
                style={{ background: identity.color }}
              >
                {identity.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="text-sm">{identity.name}</div>
              <Button size="sm" variant="ghost" onClick={handleSetName}>
                Switch identity
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={handleSetName}>
              Set your name to start commenting
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Comments ({comments.filter((c) => !c.resolved).length} open)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              className="flex-1 border rounded px-2 py-1 text-xs"
              placeholder={`Comment on scenario:${scenario} (use @name to mention)`}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddComment()}
            />
            <Button size="sm" onClick={handleAddComment} disabled={!identity}>
              Post
            </Button>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {comments.length === 0 && (
              <div className="text-xs text-muted-foreground">No comments yet.</div>
            )}
            {comments.slice().reverse().map((c) => (
              <div
                key={c.id}
                className={`flex gap-2 text-xs border rounded p-2 ${c.resolved ? "opacity-50" : ""}`}
              >
                <div
                  className="w-5 h-5 rounded-full flex-shrink-0 text-white text-[9px] flex items-center justify-center font-bold"
                  style={{ background: c.authorColor }}
                >
                  {c.author.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1">
                  <div className="font-mono text-[10px] text-muted-foreground">
                    {c.author} · {new Date(c.timestamp).toLocaleString()} · {c.targetRef}
                  </div>
                  <div>{c.text}</div>
                </div>
                {!c.resolved && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-5 text-[10px] px-1"
                    onClick={() => { resolveComment(c.id); refresh(); }}
                  >
                    Resolve
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Snapshots ({snapshots.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3">
            <input
              type="text"
              className="border rounded px-2 py-1 text-xs"
              placeholder="Snapshot name"
              value={snapName}
              onChange={(e) => setSnapName(e.target.value)}
            />
            <input
              type="text"
              className="border rounded px-2 py-1 text-xs md:col-span-1"
              placeholder="Thesis (1-2 sentences)"
              value={snapThesis}
              onChange={(e) => setSnapThesis(e.target.value)}
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSaveSnapshot} disabled={!identity}>
                Save snapshot
              </Button>
              <Button size="sm" variant="outline" onClick={handleShareLink}>
                Share link
              </Button>
            </div>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {snapshots.length === 0 && (
              <div className="text-xs text-muted-foreground">No snapshots yet.</div>
            )}
            {snapshots.slice().reverse().map((s) => (
              <div key={s.id} className="border rounded p-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">{s.name}</div>
                  <Button
                    size="sm" variant="ghost" className="h-5 text-[10px] px-1"
                    onClick={() => { deleteSnapshot(s.id); refresh(); }}
                  >
                    Delete
                  </Button>
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {s.author} · {new Date(s.timestamp).toLocaleString()} · scenario: {s.scenario}
                </div>
                {s.thesis && <div className="mt-1 italic">{s.thesis}</div>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Audit Log (last {Math.min(audit.length, 50)} entries)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1 max-h-60 overflow-y-auto text-[11px] font-mono">
            {audit.length === 0 && (
              <div className="text-muted-foreground">No audit entries yet.</div>
            )}
            {audit.slice(0, 50).map((e, i) => (
              <div key={i} className="grid grid-cols-[80px_60px_120px_1fr] gap-2 border-b py-1">
                <div className="text-muted-foreground">{new Date(e.timestamp).toLocaleTimeString()}</div>
                <div>{e.author}</div>
                <div>{e.action}</div>
                <div className="truncate">{e.detail}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
