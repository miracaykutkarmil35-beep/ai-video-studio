import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, validSession } from "./lib/auth";

const PUBLIC = new Set([
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-icon.png",
]);

/** Every page, action and media request needs a valid session. */
export const middleware = async (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  // The home-screen manifest and its icons are fetched without cookies; they
  // hold nothing but the app's name.
  if (pathname === "/login" || PUBLIC.has(pathname)) {
    return NextResponse.next();
  }
  if (await validSession(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }
  if (pathname.startsWith("/api/")) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const login = request.nextUrl.clone();
  login.pathname = "/login";
  login.search = "";
  return NextResponse.redirect(login);
};

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
