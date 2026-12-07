import { get, put } from "@vercel/blob";
import { type NextRequest, NextResponse } from "next/server";
import {
  NO_STORE,
  badRequest,
  dataPath,
  isDataKey,
  unauthorized,
} from "../blob";

// GET /habit-tracker/api/data?key=notes:2026-12  ->  { value: <json> | null }
export async function GET(req: NextRequest) {
  const denied = unauthorized(req);
  if (denied) return denied;
  const key = req.nextUrl.searchParams.get("key");
  if (!isDataKey(key)) return badRequest("bad key");

  const res = await get(dataPath(key), { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) {
    return NextResponse.json({ value: null }, { headers: NO_STORE });
  }
  const value = JSON.parse(await new Response(res.stream).text());
  return NextResponse.json({ value }, { headers: NO_STORE });
}

// PUT /habit-tracker/api/data  body { key, value }
export async function PUT(req: NextRequest) {
  const denied = unauthorized(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as {
    key?: string;
    value?: unknown;
  } | null;
  const key = body?.key ?? null;
  if (!isDataKey(key) || body?.value === undefined)
    return badRequest("bad body");

  const json = JSON.stringify(body.value);
  if (json.length > 1_000_000) return badRequest("too large");
  await put(dataPath(key), json, {
    access: "private",
    contentType: "application/json",
    allowOverwrite: true,
    addRandomSuffix: false,
  });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
