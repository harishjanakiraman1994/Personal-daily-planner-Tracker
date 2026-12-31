import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, cookieOptions, signSession, verifySession } from "./session";

/** Use at the top of every data loader / server action. Request-time API: call inside <Suspense>. */
export async function requireSession(): Promise<{ workspaceId: string }> {
  const jar = await cookies();
  const s = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!s) redirect("/login");
  return { workspaceId: s.ws };
}

export async function isSecureRequest(): Promise<boolean> {
  const h = await headers();
  return h.get("x-forwarded-proto") === "https";
}

export async function startSession(workspaceId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await signSession(workspaceId), cookieOptions(await isSecureRequest()));
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
