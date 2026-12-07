import { type NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, isValidSession } from "../auth";

/* Shared bits for the habit tracker's storage API (Vercel Blob, private store).
   Every route requires the same session cookie as the page itself. */

// Local dev writes under dev/ so testing never touches real entries.
export const ROOT = process.env.NODE_ENV === "production" ? "" : "dev/";

export const NO_STORE = { "Cache-Control": "no-store" };

export function unauthorized(req: NextRequest): NextResponse | null {
  if (isValidSession(req.cookies.get(AUTH_COOKIE)?.value)) return null;
  return NextResponse.json(
    { error: "unauthorized" },
    { status: 401, headers: NO_STORE },
  );
}

export const badRequest = (msg: string) =>
  NextResponse.json({ error: msg }, { status: 400, headers: NO_STORE });

// Data documents: "habits", or "notes|sleep|marks:YYYY-MM".
export const isDataKey = (k: string | null): k is string =>
  !!k && /^(habits|(notes|sleep|marks):\d{4}-\d{2})$/.test(k);

// Photos: one per day, "YYYY-MM-DD"; months as "YYYY-MM".
export const isPhotoKey = (k: string | null): k is string =>
  !!k && /^\d{4}-\d{2}-\d{2}$/.test(k);
export const isMonth = (k: string | null): k is string =>
  !!k && /^\d{4}-\d{2}$/.test(k);

export const dataPath = (key: string) =>
  `${ROOT}data/${key.replace(":", "/")}.json`;
export const photoPath = (key: string) => `${ROOT}photos/${key}.jpg`;
export const photoPrefix = (month: string) => `${ROOT}photos/${month}-`;
