/** Session token helpers. No DB imports: this file is also used by proxy.ts. */
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "bizos_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days, sliding
export const REFRESH_AFTER = 60 * 60 * 24; // re-issue once a day

/** `v` is the workspace's session_version; bumping it in the DB signs out every device. */
export type SessionPayload = { ws: string; v: number; iat?: number; exp?: number };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be set (32+ characters) in production");
    }
    return new TextEncoder().encode("dev-only-insecure-secret-change-me-0123456789");
  }
  return new TextEncoder().encode(s);
}

export async function signSession(ws: string, v: number): Promise<string> {
  return new SignJWT({ ws, v })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.ws !== "string" || typeof payload.v !== "number") return null;
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

export function cookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}
