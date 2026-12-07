/* Per-day photos, kept in this browser's IndexedDB (localStorage is far too
   small for images). Photos are downscaled before saving so the store stays
   small. Keys look like "2026-12-07". Nothing leaves the device. */

const DB_NAME = "habit-tracker";
const STORE = "photos";
const MAX_EDGE = 1600; // px, longest side after downscaling
const QUALITY = 0.85;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export const photoKey = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** Days in the given month that have a photo. */
export async function photoDays(
  year: number,
  month: number,
): Promise<number[]> {
  const prefix = photoKey(year, month, 1).slice(0, 8); // "2026-12-"
  const range = IDBKeyRange.bound(prefix, prefix + "￿");
  const keys = await run("readonly", (s) => s.getAllKeys(range));
  return keys.map((k) => Number(String(k).slice(8)));
}

export const getPhoto = (key: string) =>
  run<Blob | undefined>("readonly", (s) => s.get(key));

export const deletePhoto = (key: string) =>
  run("readwrite", (s) => s.delete(key));

/** Downscale (if the browser can decode it) and save. */
export async function savePhoto(key: string, file: File): Promise<void> {
  const blob = await downscale(file).catch(() => file); // undecodable: keep as-is
  await run("readwrite", (s) => s.put(blob, key));
}

async function downscale(file: File): Promise<Blob> {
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
