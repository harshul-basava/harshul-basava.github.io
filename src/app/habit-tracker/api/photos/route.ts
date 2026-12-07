import { list } from "@vercel/blob";
import { type NextRequest, NextResponse } from "next/server";
import {
  NO_STORE,
  badRequest,
  isMonth,
  photoPrefix,
  unauthorized,
} from "../blob";

// GET /habit-tracker/api/photos?month=2026-12  ->  { days: [7, 12, ...] }
export async function GET(req: NextRequest) {
  const denied = unauthorized(req);
  if (denied) return denied;
  const month = req.nextUrl.searchParams.get("month");
  if (!isMonth(month)) return badRequest("bad month");

  const prefix = photoPrefix(month);
  const { blobs } = await list({ prefix, limit: 100 });
  const days = blobs
    .map((b) => Number(b.pathname.slice(prefix.length, prefix.length + 2)))
    .filter((d) => d >= 1 && d <= 31);
  return NextResponse.json({ days }, { headers: NO_STORE });
}
