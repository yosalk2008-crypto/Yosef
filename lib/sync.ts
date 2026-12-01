"use client";

/**
 * Same game progress on every device. On iPhone/iPad the home-screen web app has its own storage, separate
 * from Safari; linked devices therefore share their localStorage ("geografik:*" and "kt-*") through Supabase.
 *
 * - kt-sync      { key, mode: "first" | "join" | "ok", at }   secret group key + last sync time
 * - kt-sync-base the values as they were after the last sync (to tell which side changed a key)
 *
 * Merge per key: changed on one side only → that side wins; changed on both → local wins, except the
 * daily results (geografik:v1), which are merged game by game, and the list of sent scores (union).
 * Right after entering a code the other device's values win, so the new device takes over its player id,
 * name and progress; its own daily results are kept.
 */
import { SUPA_KEY, SUPA_URL } from "./leaderboard";

const META = "kt-sync";
const BASE = "kt-sync-base";
const SKIP = [/^kt-sync/, /^kt-app-card$/, /^kt-sound/, /^kt-help/, /^kt-mp-outcome:/, /^kt-southbeach/];
const synced = (k: string) => (k.startsWith("geografik:") || k.startsWith("kt-")) && !SKIP.some((r) => r.test(k));

type Data = Record<string, string>;
type Meta = { key: string; mode: "first" | "join" | "ok"; at?: number };

export const SYNC_EVENT = "kt-sync";

function readJSON<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}

export function syncMeta(): Meta | null {
  return readJSON<Meta | null>(META, null);
}

function localData(): Data {
  const d: Data = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && synced(k)) {
        const v = localStorage.getItem(k);
        if (v != null) d[k] = v;
      }
    }
  } catch {}
  return d;
}

async function rpc<T>(fn: string, body: unknown): Promise<T> {
  const res = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SUPA_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${fn} ${res.status}`);
  return (await res.json()) as T;
}

type Res = { done?: boolean; state?: unknown };
/** Daily results from both sides: a finished game beats an unfinished one, otherwise the one with more progress. */
function mergeDaily(a: string | undefined, b: string | undefined): string | undefined {
  if (a == null) return b;
  if (b == null) return a;
  try {
    const A = JSON.parse(a) as { daily?: Record<string, Record<string, Res>> };
    const B = JSON.parse(b) as { daily?: Record<string, Record<string, Res>> };
    const out = { ...A, daily: { ...(A.daily || {}) } };
    for (const [day, games] of Object.entries(B.daily || {})) {
      const mine = { ...(out.daily[day] || {}) };
      for (const [g, r] of Object.entries(games)) {
        const m = mine[g];
        if (!m) mine[g] = r;
        else if (!m.done && r.done) mine[g] = r;
        else if (!m.done && !r.done && JSON.stringify(r).length > JSON.stringify(m).length) mine[g] = r;
      }
      out.daily[day] = mine;
    }
    return JSON.stringify(out);
  } catch {
    return a;
  }
}

function mergeSent(a: string | undefined, b: string | undefined) {
  try {
    const set = new Set([...(a ? (JSON.parse(a) as string[]) : []), ...(b ? (JSON.parse(b) as string[]) : [])]);
    return JSON.stringify([...set].sort().slice(-60));
  } catch {
    return a ?? b;
  }
}

function merge(local: Data, remote: Data, base: Data, remoteFirst: boolean): Data {
  const out: Data = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const L = local[k];
    const R = remote[k];
    let v: string | undefined;
    if (k === "geografik:v1") v = remoteFirst ? mergeDaily(R, L) : mergeDaily(L, R);
    else if (k === "geografik:sent") v = mergeSent(L, R);
    else if (L === R) v = L;
    else if (remoteFirst) v = R ?? L;
    else if (L === base[k]) v = R; // only the other device changed it (or removed it)
    else v = L ?? R; // changed here (or on both): this device wins
    if (v != null) out[k] = v;
  }
  return out;
}

/** Writes merged values back; returns the keys that changed on this device. */
function apply(merged: Data, local: Data): string[] {
  const changed: string[] = [];
  try {
    for (const [k, v] of Object.entries(merged)) {
      if (local[k] !== v) {
        localStorage.setItem(k, v);
        changed.push(k);
      }
    }
    for (const k of Object.keys(local)) {
      if (!(k in merged)) {
        localStorage.removeItem(k);
        changed.push(k);
      }
    }
  } catch {}
  return changed;
}

let running: Promise<string[]> | null = null;

/** Pull, merge, push. Returns the keys that changed here (empty if nothing came from other devices). */
export function syncNow(): Promise<string[]> {
  if (running) return running;
  running = doSync().finally(() => {
    running = null;
  });
  return running;
}

async function doSync(): Promise<string[]> {
  const meta = syncMeta();
  if (!meta?.key) return [];
  for (let attempt = 0; attempt < 3; attempt++) {
    const [row] = await rpc<{ data: Data; version: number }[]>("sync_get", { p_key: meta.key });
    const remote = row?.data || {};
    const local = localData();
    const merged = merge(local, remote, readJSON<Data>(BASE, {}), meta.mode === "join");
    const changed = apply(merged, local);
    const same = JSON.stringify(Object.entries(merged).sort()) === JSON.stringify(Object.entries(remote).sort());
    const ok = same ? row?.version ?? 0 : await rpc<number>("sync_put", { p_key: meta.key, p_data: merged, p_version: row?.version ?? 0 });
    if (ok !== -1) {
      writeJSON(BASE, merged);
      writeJSON(META, { key: meta.key, mode: "ok", at: Date.now() });
      if (changed.length) {
        window.dispatchEvent(new Event("geografik-store"));
      }
      window.dispatchEvent(new Event(SYNC_EVENT));
      return changed;
    }
    // someone else saved in between: read again and merge once more
  }
  return [];
}

function newKey() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** On the device that already has the progress: start (or keep) a group and get a code for the other device. */
export async function createCode(): Promise<string> {
  let meta = syncMeta();
  if (!meta?.key) {
    meta = { key: newKey(), mode: "first" };
    writeJSON(META, meta);
  }
  await syncNow();
  return rpc<string>("sync_code_create", { p_key: meta.key });
}

/** On the new device: join with a code. Returns false for a wrong or expired code. */
export async function joinWithCode(code: string): Promise<boolean> {
  const key = await rpc<string | null>("sync_code_redeem", { p_code: code });
  if (!key) return false;
  writeJSON(META, { key, mode: "join" });
  localStorage.removeItem(BASE);
  await syncNow();
  return true;
}

/** Stop syncing on this device (its progress stays as it is). */
export function disconnect() {
  try {
    localStorage.removeItem(META);
    localStorage.removeItem(BASE);
  } catch {}
  window.dispatchEvent(new Event(SYNC_EVENT));
}
