// Phase I — collaboration: identity, comments, snapshots, audit log,
// shareable links. All client-side, localStorage-backed.

const LS_KEYS = {
  identity: "memory-cycle:identity",
  comments: "memory-cycle:comments",
  snapshots: "memory-cycle:snapshots",
  audit: "memory-cycle:audit",
} as const;

// In-memory fallback for environments where localStorage is unavailable
// (some jsdom configurations, server-side rendering).
const memStore: Record<string, string> = {};

function ls(): Storage {
  try {
    if (typeof globalThis !== "undefined") {
      const w = (globalThis as unknown as { window?: Window }).window;
      if (w && w.localStorage) return w.localStorage;
    }
  } catch {
    // some jsdom setups throw
  }
  return {
    getItem: (k: string) => memStore[k] ?? null,
    setItem: (k: string, v: string) => { memStore[k] = v; },
    removeItem: (k: string) => { delete memStore[k]; },
    clear: () => { for (const k in memStore) delete memStore[k]; },
  } as Storage;
}

export interface Identity {
  name: string;
  color: string;
}

const PALETTE = [
  "#ef4444", "#f97316", "#eab308", "#84cc16",
  "#10b981", "#06b6d4", "#3b82f6", "#a855f7",
];

function hashColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length];
}

export function getIdentity(): Identity | null {
  if (typeof window === "undefined") return null;
  const raw = ls().getItem(LS_KEYS.identity);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Identity;
  } catch {
    return null;
  }
}

export function setIdentity(name: string): Identity {
  const id: Identity = { name, color: hashColor(name) };
  ls().setItem(LS_KEYS.identity, JSON.stringify(id));
  return id;
}

// ---- Comments ------------------------------------------------------------

export interface Comment {
  id: string;
  author: string;
  authorColor: string;
  timestamp: number; // unix ms
  targetRef: string; // e.g. "panel:dashboard:KPI-mu-pt-davidson"
  text: string;
  parentId?: string;
  resolved: boolean;
}

export function listComments(): Comment[] {
  if (typeof window === "undefined") return [];
  const raw = ls().getItem(LS_KEYS.comments);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Comment[];
  } catch {
    return [];
  }
}

export function addComment(
  targetRef: string,
  text: string,
  parentId?: string,
): Comment {
  const id = getIdentity() ?? { name: "anon", color: "#888" };
  const c: Comment = {
    id: `c-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    author: id.name,
    authorColor: id.color,
    timestamp: Date.now(),
    targetRef,
    text,
    parentId,
    resolved: false,
  };
  const all = listComments();
  all.push(c);
  ls().setItem(LS_KEYS.comments, JSON.stringify(all));
  return c;
}

export function resolveComment(commentId: string): void {
  const all = listComments();
  for (const c of all) if (c.id === commentId) c.resolved = true;
  ls().setItem(LS_KEYS.comments, JSON.stringify(all));
}

// Parse @mentions from text body.
export function parseMentions(text: string): string[] {
  const matches = text.match(/@(\w+)/g) ?? [];
  return matches.map((m) => m.slice(1));
}

// ---- Snapshots -----------------------------------------------------------

export interface Snapshot {
  id: string;
  author: string;
  authorColor: string;
  timestamp: number;
  name: string;
  thesis: string;
  scenario: string;
  // We store the UIOverrides JSON blob; full inputs are reconstructed via buildInputs.
  overrides: unknown;
}

export function listSnapshots(): Snapshot[] {
  if (typeof window === "undefined") return [];
  const raw = ls().getItem(LS_KEYS.snapshots);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Snapshot[];
  } catch {
    return [];
  }
}

export function saveSnapshot(
  name: string,
  thesis: string,
  scenario: string,
  overrides: unknown,
): Snapshot {
  const id = getIdentity() ?? { name: "anon", color: "#888" };
  const s: Snapshot = {
    id: `s-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    author: id.name,
    authorColor: id.color,
    timestamp: Date.now(),
    name, thesis, scenario, overrides,
  };
  const all = listSnapshots();
  all.push(s);
  ls().setItem(LS_KEYS.snapshots, JSON.stringify(all));
  return s;
}

export function deleteSnapshot(id: string): void {
  const next = listSnapshots().filter((s) => s.id !== id);
  ls().setItem(LS_KEYS.snapshots, JSON.stringify(next));
}

// ---- Audit log -----------------------------------------------------------

export interface AuditEntry {
  timestamp: number;
  author: string;
  action: string;
  detail: string;
  scenarioActive: string;
}

const AUDIT_CAP = 5000;

export function appendAudit(
  action: string,
  detail: string,
  scenarioActive: string,
): void {
  if (typeof window === "undefined") return;
  const all = listAudit();
  const id = getIdentity() ?? { name: "anon", color: "#888" };
  all.push({
    timestamp: Date.now(),
    author: id.name,
    action,
    detail,
    scenarioActive,
  });
  // Rotate at cap (keep most recent).
  const trimmed = all.length > AUDIT_CAP ? all.slice(all.length - AUDIT_CAP) : all;
  ls().setItem(LS_KEYS.audit, JSON.stringify(trimmed));
}

export function listAudit(): AuditEntry[] {
  if (typeof window === "undefined") return [];
  const raw = ls().getItem(LS_KEYS.audit);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as AuditEntry[];
  } catch {
    return [];
  }
}

// ---- Shareable links ------------------------------------------------------
// Encode active scenario + overrides into URL fragment as base64-encoded JSON.
// Compression deferred (LZ-string would add a dep); fragment max ~50KB.

export function encodeShareLink(
  scenario: string,
  overrides: unknown,
  thesis = "",
): string {
  const payload = JSON.stringify({ scenario, overrides, thesis, v: 1 });
  if (typeof window === "undefined") return "";
  const b64 = window.btoa(unescape(encodeURIComponent(payload)));
  if (b64.length > 50_000) {
    throw new Error("Share payload exceeds 50KB — use a Snapshot instead.");
  }
  return `${window.location.origin}${window.location.pathname}#share=${b64}`;
}

export function decodeShareLink(href: string): {
  scenario: string;
  overrides: unknown;
  thesis: string;
} | null {
  const m = href.match(/#share=([A-Za-z0-9+/=]+)/);
  if (!m) return null;
  try {
    const json = decodeURIComponent(escape(window.atob(m[1])));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Test-friendly versions that take an explicit base URL (for unit tests).
export function encodeShareLinkRaw(
  scenario: string,
  overrides: unknown,
  thesis = "",
): string {
  const payload = JSON.stringify({ scenario, overrides, thesis, v: 1 });
  // Use Buffer in node, btoa in browser.
  const b64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(payload, "utf8").toString("base64")
      : btoa(unescape(encodeURIComponent(payload)));
  return b64;
}

export function decodeShareLinkRaw(b64: string): {
  scenario: string;
  overrides: unknown;
  thesis: string;
} | null {
  try {
    const json =
      typeof Buffer !== "undefined"
        ? Buffer.from(b64, "base64").toString("utf8")
        : decodeURIComponent(escape(atob(b64)));
    return JSON.parse(json);
  } catch {
    return null;
  }
}
