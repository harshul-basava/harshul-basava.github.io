import { del, get, put } from "@vercel/blob";
import { type NextRequest, NextResponse } from "next/server";
import {
  NO_STORE,
  badRequest,
  isPhotoKey,
  photoPath,
  unauthorized,
} from "../blob";

const MAX_BYTES = 4 * 1024 * 1024; // under Vercel's 4.5 MB request limit

// GET /habit-tracker/api/photo?key=2026-12-07  ->  the image (streamed)
export async function GET(req: NextRequest) {
  const denied = unauthorized(req);
  if (denied) return denied;
  const key = req.nextUrl.searchParams.get("key");
  if (!isPhotoKey(key)) return badRequest("bad key");

  const res = await get(photoPath(key), { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) {
    return new NextResponse("not found", { status: 404, headers: NO_STORE });
  }
  return new NextResponse(res.stream, {
    headers: {
      ...NO_STORE,
      "Content-Type": res.blob.contentType || "image/jpeg",
    },
  });
}

// PUT /habit-tracker/api/photo?key=2026-12-07  body: image bytes
export async function PUT(req: NextRequest) {
  const denied = unauthorized(req);
  if (denied) return denied;
  const key = req.nextUrl.searchParams.get("key");
  if (!isPhotoKey(key)) return badRequest("bad key");

  const type = req.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) return badRequest("not an image");
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES)
    return badRequest("bad size");

  await put(photoPath(key), bytes, {
    access: "private",
    contentType: type,
    allowOverwrite: true,
    addRandomSuffix: false,
  });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

// DELETE /habit-tracker/api/photo?key=2026-12-07
export async function DELETE(req: NextRequest) {
  const denied = unauthorized(req);
  if (denied) return denied;
  const key = req.nextUrl.searchParams.get("key");
  if (!isPhotoKey(key)) return badRequest("bad key");
  await del(photoPath(key));
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
