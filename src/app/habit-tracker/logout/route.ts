import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, AUTH_PATH } from "../auth";

// Visiting /habit-tracker/logout clears the auth cookie and returns to the gate.
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL(AUTH_PATH, request.url));
  // Must match the path the cookie was set with, or the browser keeps it.
  response.cookies.set(AUTH_COOKIE, "", { path: AUTH_PATH, maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
