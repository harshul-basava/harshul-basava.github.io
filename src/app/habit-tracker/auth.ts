import { createHash, timingSafeEqual } from "node:crypto";

// Server-only helpers. The password lives in the HABIT_TRACKER_PASSWORD env var
// (never in this public repo). If it's unset, the page stays locked.

export const AUTH_COOKIE = "habit_tracker_auth";
export const AUTH_PATH = "/habit-tracker";
export const AUTH_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function getPassword(): string | null {
  const pw = process.env.HABIT_TRACKER_PASSWORD;
  return pw ? pw : null;
}

/** Cookie value proving the visitor knew the password (not the password itself). */
export function sessionToken(): string | null {
  const pw = getPassword();
  return pw ? digest(`habit-tracker-session:${pw}`).toString("hex") : null;
}

export function checkPassword(input: string): boolean {
  const pw = getPassword();
  if (!pw) return false;
  return timingSafeEqual(digest(input), digest(pw));
}

export function isValidSession(cookieValue: string | undefined): boolean {
  const expected = sessionToken();
  if (!expected || !cookieValue || cookieValue.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(cookieValue), Buffer.from(expected));
}
