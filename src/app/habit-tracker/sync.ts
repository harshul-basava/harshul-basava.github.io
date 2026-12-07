"use client";

import { useEffect, useState } from "react";

/* ─────────────────────────────────────────────────────────────
   Server sync for the habit tracker.

   localStorage stays the working copy (instant reads, works offline), and
   the server (Vercel Blob via /habit-tracker/api/data) is the shared truth:

   • pull(keys): fetch each key from the server into localStorage, except
     keys with unsent local edits ("dirty"), which are pushed instead.
   • markDirty(key): called by save(); schedules a debounced push.
   • First time a device sees a key, server + local copies are MERGED, so
     data entered on separate devices before sync existed isn't lost.
   ───────────────────────────────────────────────────────────── */

const API = "/habit-tracker/api/data";
const PREFIX = "habit-tracker:";
const DIRTY = `${PREFIX}sync:dirty`; // keys with unsent edits
const MERGED = `${PREFIX}sync:merged`; // keys already merged once on this device

const serverKey = (lsKey: string) => lsKey.slice(PREFIX.length); // "notes:2026-12"

function readSet(name: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(name) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
function writeSet(name: string, s: Set<string>) {
  try {
    localStorage.setItem(name, JSON.stringify([...s]));
  } catch {}
}
function readLocal(lsKey: string): unknown {
  try {
    const raw = localStorage.getItem(lsKey);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

/* Deep-ish merge used only for the one-time per-device merge:
   arrays of {id} (habits) union by id; objects merge per key (server wins on
   a direct conflict); anything else prefers the server value. */
function merge(server: unknown, local: unknown): unknown {
  if (server == null) return local;
  if (local == null) return server;
  if (Array.isArray(server) && Array.isArray(local)) {
    const ids = new Set(server.map((x: { id?: string }) => x?.id));
    return [
      ...server,
      ...local.filter((x: { id?: string }) => !ids.has(x?.id)),
    ];
  }
  if (typeof server === "object" && typeof local === "object") {
    const out: Record<string, unknown> = { ...(local as object) };
    for (const [k, v] of Object.entries(server as object)) {
      out[k] = k in out ? merge(v, out[k]) : v;
    }
    return out;
  }
  return server;
}

/* ── Pushing local edits ── */

let timer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;

export function markDirty(lsKey: string) {
  const dirty = readSet(DIRTY);
  dirty.add(lsKey);
  writeSet(DIRTY, dirty);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), 600);
}

async function pushKey(lsKey: string, keepalive = false): Promise<boolean> {
  const value = readLocal(lsKey);
  if (value === null) return true; // nothing to send
  try {
    const res = await fetch(API, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        key: serverKey(lsKey),
        value,
      }),
      keepalive,
    });
    return res.ok;
  } catch {
    return false; // offline: stays dirty, retried later
  }
}

export function flush(keepalive = false): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    for (const key of readSet(DIRTY)) {
      if (await pushKey(key, keepalive)) {
        const d = readSet(DIRTY);
        d.delete(key);
        writeSet(DIRTY, d);
      }
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/* ── Pulling the server copy ── */

async function pullKey(lsKey: string): Promise<void> {
  if (readSet(DIRTY).has(lsKey)) return; // local edits win until they're sent
  const res = await fetch(
    `${API}?key=${encodeURIComponent(serverKey(lsKey))}`,
    {
      cache: "no-store",
    },
  );
  if (!res.ok) throw new Error(`pull ${res.status}`);
  const { value } = (await res.json()) as { value: unknown };

  const merged = readSet(MERGED);
  if (!merged.has(lsKey)) {
    // First sync of this key on this device: combine both copies.
    const local = readLocal(lsKey);
    const combined = merge(value, local);
    // Nothing on either side: leave this key unset (don't invent a value).
    if (combined != null) {
      localStorage.setItem(lsKey, JSON.stringify(combined));
      if (JSON.stringify(combined) !== JSON.stringify(value)) markDirty(lsKey);
    }
    merged.add(lsKey);
    writeSet(MERGED, merged);
    return;
  }
  if (value !== null) localStorage.setItem(lsKey, JSON.stringify(value));
}

export async function pull(lsKeys: string[]): Promise<void> {
  await flush();
  await Promise.all(lsKeys.map(pullKey));
  await flush();
}

/* Pulls `keys` and returns an id for the last completed pull (null until the
   first). Render the view keyed by it: the old view stays up while a re-pull
   runs, then remounts with fresh data. Slow/offline falls back to local data
   after 5s. Re-pulls whenever the keys or `version` change. */
export function useSynced(keys: string[], version: number): string | null {
  const id = keys.join("|") + "#" + version;
  const [readyId, setReadyId] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const done = () => alive && setReadyId(id);
    const timeout = setTimeout(done, 5000); // slow/offline: fall back to local
    pull(id.split("#")[0].split("|"))
      .catch(() => {})
      .finally(() => {
        clearTimeout(timeout);
        done();
      });
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
  }, [id]);
  return readyId;
}

/* Bumps when the tab becomes visible again, so views re-pull (e.g. to show
   what was entered on the phone). Also pushes pending edits when hidden. */
export function useResyncOnFocus(): [number, () => void] {
  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") setVersion((v) => v + 1);
      else void flush(true);
    };
    const onOnline = () => void flush();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", onOnline);
    };
  }, []);
  return [version, bump];
}
