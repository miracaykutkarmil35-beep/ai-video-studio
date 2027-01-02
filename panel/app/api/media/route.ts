/**
 * Serves films, covers and review sheets that live in the repository, with
 * byte-range support so video can be scrubbed: from disk in local mode,
 * passed through from GitHub otherwise (GitHub serves raw files as generic
 * binary, which browsers will not play). Films uploaded to a release are
 * loaded from the release directly and never pass through here.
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
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
};
const ALLOWED = [
  "out/studio/",
  "renders/",
  "studio/productions/",
  "public/studio/voices/",
  "public/dizi/characters/",
  "dizi/diziler/",
];

export const GET = async (request: NextRequest) => {
  const file = request.nextUrl.searchParams.get("file") ?? "";
  const type = TYPES[path.extname(file)];
  const full = path.resolve(LOCAL_ROOT, file);
  const store = getStore();
  if (
    !type ||
    !ALLOWED.some((dir) => full.startsWith(path.join(LOCAL_ROOT, dir)))
  ) {
    return new NextResponse("Not found", { status: 404 });
  }
  const disposition: Record<string, string> = request.nextUrl.searchParams.has(
    "download",
  )
    ? { "Content-Disposition": `attachment; filename="${path.basename(full)}"` }
    : {};
  if (store.fetchRaw) {
    const upstream = await store.fetchRaw(
      path.relative(LOCAL_ROOT, full),
      request.headers.get("range"),
    );
    if (!upstream.ok || !upstream.body) {
      return new NextResponse("Not found", { status: 404 });
    }
    const pass: Record<string, string> = {};
    for (const name of ["content-range", "content-length", "accept-ranges"]) {
      const value = upstream.headers.get(name);
      if (value) {
        pass[name] = value;
      }
    }
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: {
        ...pass,
        ...disposition,
        "Content-Type": type,
        "Cache-Control": "private, max-age=60",
      },
    });
  }
  if (!existsSync(full)) {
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
