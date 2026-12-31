import { NextResponse, type NextRequest } from "next/server";
import {
  isSiteCurrentlyLocked,
  SITE_LOCK_COOKIE,
  verifyUnlockToken,
} from "@/lib/site-lock";

const PUBLIC_EXACT = new Set([
  "/locked",
  "/api/unlock",
  "/favicon.ico",
  "/favicon-48x48.png",
  "/favicon-96x96.png",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/icon.svg",
  "/apple-touch-icon.png",
  "/manifest.webmanifest",
  "/robots.txt",
  "/sw.js",
]);

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  if (pathname.startsWith("/_next/")) return true;
  return false;
}

function isDataOrApiPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/notes/") ||
    pathname.startsWith("/content-assets/")
  );
}

export async function proxy(request: NextRequest) {
  if (!isSiteCurrentlyLocked()) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (isPublicPath(pathname)) return NextResponse.next();

  const token = request.cookies.get(SITE_LOCK_COOKIE)?.value;
  const unlocked = await verifyUnlockToken(token);
  if (unlocked) return NextResponse.next();

  if (isDataOrApiPath(pathname)) {
    return NextResponse.json({ error: "Site is locked" }, { status: 401 });
  }

  const lockedUrl = request.nextUrl.clone();
  lockedUrl.pathname = "/locked";
  lockedUrl.search = "";
  const response = NextResponse.rewrite(lockedUrl);
  response.headers.set("Cache-Control", "no-store, must-revalidate");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
