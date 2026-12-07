/* Per-day photos, stored on the server (private Vercel Blob behind the
   tracker's password cookie) so every device sees them. Keys look like
   "2026-12-07". Photos are downscaled in the browser before upload.

   Photos saved before sync existed live in this browser's IndexedDB;
   migrateLocalPhotos() uploads them once and then removes the local copy. */

const API = "/habit-tracker/api";
const MAX_EDGE = 1600; // px, longest side after downscaling
const QUALITY = 0.85;

export const photoKey = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** Days in the given month that have a photo. */
export async function photoDays(
  year: number,
  month: number,
): Promise<number[]> {
  const m = photoKey(year, month, 1).slice(0, 7); // "2026-12"
  const res = await fetch(`${API}/photos?month=${m}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`photos ${res.status}`);
  return ((await res.json()) as { days: number[] }).days;
}

export async function getPhoto(key: string): Promise<Blob | undefined> {
  const res = await fetch(`${API}/photo?key=${key}`, { cache: "no-store" });
  return res.ok ? res.blob() : undefined;
}

export async function deletePhoto(key: string): Promise<void> {
  const res = await fetch(`${API}/photo?key=${key}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`delete ${res.status}`);
}

/** Downscale (if the browser can decode it) and upload. */
export async function savePhoto(key: string, file: Blob): Promise<void> {
  const blob = await downscale(file).catch(() => file); // undecodable: send as-is
  const res = await fetch(`${API}/photo?key=${key}`, {
    method: "PUT",
    headers: { "content-type": blob.type || "image/jpeg" },
    body: blob,
  });
  if (!res.ok) throw new Error(`upload ${res.status}`);
}

async function downscale(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("encode failed"))),
      "image/jpeg",
      QUALITY,
    ),
  );
}

/* ── One-time move of pre-sync photos from IndexedDB to the server ── */

const LEGACY_DB = "habit-tracker";
const LEGACY_STORE = "photos";
const MIGRATED = "habit-tracker:sync:photos-migrated";

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** Returns true if any photos were moved (so views should refresh). */
export async function migrateLocalPhotos(): Promise<boolean> {
  if (localStorage.getItem(MIGRATED)) return false;
  // Don't create the legacy DB if this browser never had one. (databases()
  // can be missing/failing on older browsers: then just try to open it.)
  const dbs = await Promise.resolve()
    .then(() => indexedDB.databases())
    .catch(() => null);
  if (dbs && !dbs.some((d) => d.name === LEGACY_DB)) {
    localStorage.setItem(MIGRATED, "1");
    return false;
  }
  const open = indexedDB.open(LEGACY_DB, 1);
  open.onupgradeneeded = () => open.result.createObjectStore(LEGACY_STORE);
  const db = await req(open);
  try {
    const keys = (await req(
      db.transaction(LEGACY_STORE).objectStore(LEGACY_STORE).getAllKeys(),
    )) as string[];
    let moved = 0;
    for (const key of keys) {
      const blob = (await req(
        db.transaction(LEGACY_STORE).objectStore(LEGACY_STORE).get(key),
      )) as Blob | undefined;
      if (!blob) continue;
      // Already downscaled when it was saved, so upload as-is.
      const res = await fetch(`${API}/photo?key=${key}`, {
        method: "PUT",
        headers: { "content-type": blob.type || "image/jpeg" },
        body: blob,
      });
      if (!res.ok) return moved > 0; // try the rest next time
      await req(
        db
          .transaction(LEGACY_STORE, "readwrite")
          .objectStore(LEGACY_STORE)
          .delete(key),
      );
      moved++;
    }
    localStorage.setItem(MIGRATED, "1");
    return moved > 0;
  } finally {
    db.close();
  }
}
