import "server-only";
import { eq } from "drizzle-orm";
import { db, schema, sqlite } from "@/db";

/** Shared PIN-guess limit for every place that checks the PIN (login, change PIN). */
export const MAX_TRIES = 5;
const LOCK_MS = 5 * 60 * 1000;

/**
 * Counts this attempt before the slow argon2 check, in one SQLite statement, so parallel
 * requests can't all slip under the limit. Returns null while locked.
 */
export function reserveAttempt(id: string): { failedAttempts: number; lockedUntil: number } | null {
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

export function clearAttempts(id: string) {
  db.update(schema.workspaces).set({ failedAttempts: 0, lockedUntil: 0 }).where(eq(schema.workspaces.id, id)).run();
}

export function lockMessage(id: string): string {
  const ws = db
    .select({ lockedUntil: schema.workspaces.lockedUntil })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, id))
    .get();
  const mins = Math.max(1, Math.ceil(((ws?.lockedUntil ?? 0) - Date.now()) / 60000));
  return `Too many wrong tries. Try again in ${mins} min.`;
}
