"use server";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema, sqlite } from "@/db";
import { endSession, startSession } from "@/lib/auth";
import { getDefaultWorkspace } from "@/lib/data/workspace";
import { pinSchema } from "@/lib/validators";

const MAX_TRIES = 5;
const LOCK_MS = 5 * 60 * 1000;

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

/**
 * Counts this attempt before the slow argon2 check, in one SQLite statement, so parallel
 * requests can't all slip under the limit. Returns null while locked.
 */
function reserveAttempt(id: string): { failedAttempts: number; lockedUntil: number } | null {
  const now = Date.now();
  const row = sqlite()
    .prepare(
      `UPDATE workspaces
         SET failed_attempts = CASE WHEN failed_attempts + 1 >= ? THEN 0 ELSE failed_attempts + 1 END,
             locked_until    = CASE WHEN failed_attempts + 1 >= ? THEN ? ELSE locked_until END
       WHERE id = ? AND locked_until <= ?
       RETURNING failed_attempts AS failedAttempts, locked_until AS lockedUntil`,
    )
    .get(MAX_TRIES, MAX_TRIES, now + LOCK_MS, id, now) as
    | { failedAttempts: number; lockedUntil: number }
    | undefined;
  return row ?? null;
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
  if (!attempt) {
    const fresh = getDefaultWorkspace();
    const mins = Math.max(1, Math.ceil((fresh.lockedUntil - Date.now()) / 60000));
    return { error: `Too many wrong tries. Try again in ${mins} min.` };
  }

  if (!(await verify(ws.pinHash, pin))) {
    const locked = attempt.lockedUntil > Date.now();
    return {
      error: locked
        ? "Too many wrong tries. Locked for 5 minutes."
        : `Wrong PIN. ${MAX_TRIES - attempt.failedAttempts} tries left.`,
    };
  }

  db.update(w).set({ failedAttempts: 0, lockedUntil: 0 }).where(eq(w.id, ws.id)).run();
  await startSession(ws.id, ws.sessionVersion);
  redirect(safeNext(form.get("next")));
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}
