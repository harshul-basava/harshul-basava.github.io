"use server";

import { cookies } from "next/headers";
import { AUTH_COOKIE, AUTH_MAX_AGE, AUTH_PATH, checkPassword, sessionToken } from "./auth";

export type UnlockState = { error: string | null };

export async function unlock(_prev: UnlockState, formData: FormData): Promise<UnlockState> {
  const input = formData.get("password");
  const token = sessionToken();
  if (typeof input !== "string" || !token || !checkPassword(input)) {
    return { error: "Wrong password" };
  }

  (await cookies()).set(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: AUTH_PATH,
    maxAge: AUTH_MAX_AGE,
  });
  return { error: null };
}
