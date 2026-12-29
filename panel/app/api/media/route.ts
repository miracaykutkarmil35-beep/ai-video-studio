/**
 * Serves films, covers and review sheets from the local repository, with
 * byte-range support so video can be scrubbed. Only used in local mode; on
 * GitHub the browser loads media from the release or raw address directly.
 * The session is checked by middleware before a request gets here.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { getStore, LOCAL_ROOT } from "@/lib/store";

const TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};
const ALLOWED = ["out/studio/", "renders/", "studio/productions/"];

export const GET = async (request: NextRequest) => {
  const file = request.nextUrl.searchParams.get("file") ?? "";
  const type = TYPES[path.extname(file)];
  const full = path.resolve(LOCAL_ROOT, file);
  if (
    getStore().mode !== "local" ||
    !type ||
    !ALLOWED.some((dir) => full.startsWith(path.join(LOCAL_ROOT, dir))) ||
    !existsSync(full)
  ) {
    return new NextResponse("Not found", { status: 404 });
  }
  const size = statSync(full).size;
  const range = request.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=60",
  };
  if (request.nextUrl.searchParams.has("download")) {
    headers["Content-Disposition"] =
      `attachment; filename="${path.basename(full)}"`;
  }
  if (range && (range[1] || range[2])) {
    const start = range[1]
      ? Number(range[1])
      : Math.max(0, size - Number(range[2]));
    const end =
      range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` },
      });
    }
    return new NextResponse(
      Readable.toWeb(createReadStream(full, { start, end })) as ReadableStream,
      {
        status: 206,
        headers: {
          ...headers,
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Content-Length": String(end - start + 1),
        },
      },
    );
  }
  return new NextResponse(
    Readable.toWeb(createReadStream(full)) as ReadableStream,
    {
      headers: { ...headers, "Content-Length": String(size) },
    },
  );
};
