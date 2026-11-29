import type { ThreatRecord } from "./types";

/**
 * Append-only, hash-chained revision history. Each entry commits to the
 * full record and the previous entry, so silent edits are detectable.
 * Uses Web Crypto (browser and Node >= 18).
 */
export interface Revision {
  seq: number;
  threatId: string;
  at: string;
  author: string;
  reason: string;            // what changed and why
  changedFields: string[];
  recordHash: string;
  prevHash: string;          // "GENESIS" for the first entry
  hash: string;
  record: ThreatRecord;
}

/** Deterministic JSON: sorted keys, so the same record always hashes the same. */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
}

export async function sha256(s: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function diffFields(a: ThreatRecord | undefined, b: ThreatRecord): string[] {
  if (!a) return ["*"];
  return (Object.keys(b) as (keyof ThreatRecord)[]).filter((k) => canonical(a[k]) !== canonical(b[k]));
}

export async function appendRevision(
  log: Revision[], record: ThreatRecord, author: string, reason: string, at = new Date().toISOString(),
): Promise<Revision[]> {
  if (!reason.trim()) throw new Error("a revision reason is required");
  const prior = [...log].reverse().find((r) => r.threatId === record.id);
  const changed = diffFields(prior?.record, record);
  if (prior && changed.length === 0) throw new Error("no change to record");
  const prev = log.at(-1);
  const recordHash = await sha256(canonical(record));
  const base = { seq: log.length, threatId: record.id, at, author, reason, changedFields: changed, recordHash, prevHash: prev?.hash ?? "GENESIS" };
  const hash = await sha256(canonical(base));
  return [...log, { ...base, hash, record: structuredClone(record) }];
}

export async function verifyLog(log: Revision[]): Promise<{ ok: boolean; brokenAt?: number }> {
  for (let i = 0; i < log.length; i++) {
    const { hash, record, ...base } = log[i];
    if (base.seq !== i || base.prevHash !== (i === 0 ? "GENESIS" : log[i - 1].hash)) return { ok: false, brokenAt: i };
    if (base.recordHash !== (await sha256(canonical(record)))) return { ok: false, brokenAt: i };
    if (hash !== (await sha256(canonical(base)))) return { ok: false, brokenAt: i };
  }
  return { ok: true };
}
