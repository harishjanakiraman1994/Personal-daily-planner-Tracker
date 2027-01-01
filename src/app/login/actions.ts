"use server";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { endSession, startSession } from "@/lib/auth";
import { getDefaultWorkspace } from "@/lib/data/workspace";
import { MAX_TRIES, clearAttempts, lockMessage, reserveAttempt } from "@/lib/pin-attempts";
import { pinSchema } from "@/lib/validators";


export type LoginState = { error?: string };

/** Same-origin path only. Parsed with the URL parser browsers use, so "/\\evil.com" and friends are refused. */
function safeNext(next: FormDataEntryValue | null): string {
  if (typeof next !== "string" || !next.startsWith("/") || /[\\\x00-\x1f]/.test(next)) return "/";
  try {
    const base = "http://internal.invalid";
    const u = new URL(next, base);
    if (u.origin !== base || u.pathname.startsWith("//")) return "/";
    return u.pathname + u.search;
  } catch {
    return "/";
  }
}



export async function loginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = pinSchema.safeParse(form.get("pin"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const pin = parsed.data;
  const ws = getDefaultWorkspace();
  const w = schema.workspaces;

  // First run: this PIN becomes the PIN.
  if (!ws.pinHash) {
    const confirm = form.get("confirm");
    if (confirm !== pin) return { error: "The two PINs don't match" };
    // Only succeeds while no PIN exists, so two first-run requests can't both claim the app.
    const set = db
      .update(w)
      .set({ pinHash: await hash(pin) })
      .where(and(eq(w.id, ws.id), isNull(w.pinHash)))
      .run();
    if (set.changes !== 1) return { error: "A PIN is already set. Enter it to unlock." };
    await startSession(ws.id, ws.sessionVersion);
    redirect("/");
  }

  const attempt = reserveAttempt(ws.id);
  if (!attempt) return { error: lockMessage(ws.id) };

  if (!(await verify(ws.pinHash, pin))) {
    const locked = attempt.lockedUntil > Date.now();
    return {
      error: locked
        ? "Too many wrong tries. Locked for 5 minutes."
        : `Wrong PIN. ${MAX_TRIES - attempt.failedAttempts} tries left.`,
    };
  }

  clearAttempts(ws.id);
  await startSession(ws.id, ws.sessionVersion);
  redirect(safeNext(form.get("next")));
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}
