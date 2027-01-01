import { NextResponse, type NextRequest } from "next/server";
import {
  REFRESH_AFTER,
  SESSION_COOKIE,
  cookieOptions,
  signSession,
  verifySession,
} from "@/lib/session";

const PUBLIC = ["/login", "/manifest.webmanifest", "/sw.js", "/offline", "/icons/"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p))) return NextResponse.next();

  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }

  const res = NextResponse.next();
  // Sliding 30-day session: re-issue at most once a day.
  const now = Math.floor(Date.now() / 1000);
  if (session.iat && now - session.iat > REFRESH_AFTER) {
    const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
    res.cookies.set(SESSION_COOKIE, await signSession(session.ws, session.v), cookieOptions(secure));
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico|webp|jpg)$).*)"],
};
