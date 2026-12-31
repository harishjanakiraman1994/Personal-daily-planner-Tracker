"use server";
import { hash, verify } from "@node-rs/argon2";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { endSession, startSession } from "@/lib/auth";
import { getDefaultWorkspace } from "@/lib/data/workspace";
import { pinSchema } from "@/lib/validators";

const MAX_TRIES = 5;
const LOCK_MS = 5 * 60 * 1000;

export type LoginState = { error?: string };

function safeNext(next: FormDataEntryValue | null): string {
  const n = typeof next === "string" ? next : "/";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/";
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
    db.update(w).set({ pinHash: await hash(pin) }).where(eq(w.id, ws.id)).run();
    await startSession(ws.id);
    redirect("/");
  }

  if (ws.lockedUntil > Date.now()) {
    const mins = Math.ceil((ws.lockedUntil - Date.now()) / 60000);
    return { error: `Too many wrong tries. Try again in ${mins} min.` };
  }

  if (!(await verify(ws.pinHash, pin))) {
    const tries = ws.failedAttempts + 1;
    const locked = tries >= MAX_TRIES;
    db.update(w)
      .set({ failedAttempts: locked ? 0 : tries, lockedUntil: locked ? Date.now() + LOCK_MS : 0 })
      .where(eq(w.id, ws.id))
      .run();
    return {
      error: locked ? "Too many wrong tries. Locked for 5 minutes." : `Wrong PIN. ${MAX_TRIES - tries} tries left.`,
    };
  }

  db.update(w).set({ failedAttempts: 0, lockedUntil: 0 }).where(eq(w.id, ws.id)).run();
  await startSession(ws.id);
  redirect(safeNext(form.get("next")));
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}
