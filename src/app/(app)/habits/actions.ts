"use server";
import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireSession } from "@/lib/auth";
import { isISODate, today } from "@/lib/dates";
import { fieldErrors, goalSchema, habitSchema, type ActionResult } from "@/lib/validators";

const h = schema.habits;
const l = schema.habitLogs;
const g = schema.goals;

function ownHabit(workspaceId: string, id: string) {
  return db.select().from(h).where(and(eq(h.id, id), eq(h.workspaceId, workspaceId))).get();
}

/** 1-tap tick. Returns the new state. */
export async function toggleHabit(habitId: string, date: string, done: boolean): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  if (!isISODate(date) || date > today()) return { ok: false, error: "You can't tick future days" };
  if (!ownHabit(workspaceId, habitId)) return { ok: false, error: "Habit not found" };
  if (done) {
    db.insert(l).values({ habitId, logDate: date }).onConflictDoNothing().run();
  } else {
    db.delete(l).where(and(eq(l.habitId, habitId), eq(l.logDate, date))).run();
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveHabit(input: unknown): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const parsed = habitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Add an icon and a name", fields: fieldErrors(parsed.error) };
  const { id, ...v } = parsed.data;
  if (id) {
    if (!ownHabit(workspaceId, id)) return { ok: false, error: "Habit not found" };
    db.update(h).set(v).where(eq(h.id, id)).run();
  } else {
    const count = db.select().from(h).where(eq(h.workspaceId, workspaceId)).all().length;
    db.insert(h).values({ ...v, workspaceId, sortOrder: count }).run();
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setHabitActive(id: string, isActive: boolean): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  if (!ownHabit(workspaceId, id)) return { ok: false, error: "Habit not found" };
  db.update(h).set({ isActive }).where(eq(h.id, id)).run();
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function moveHabit(id: string, dir: -1 | 1): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const all = db.select().from(h).where(eq(h.workspaceId, workspaceId)).orderBy(asc(h.sortOrder)).all();
  const i = all.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= all.length) return { ok: true };
  [all[i], all[j]] = [all[j], all[i]];
  db.transaction(() => all.forEach((x, idx) => db.update(h).set({ sortOrder: idx }).where(eq(h.id, x.id)).run()));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveGoal(input: unknown): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the goal", fields: fieldErrors(parsed.error) };
  const { id, ...v } = parsed.data;
  if (id) {
    db.update(g).set(v).where(and(eq(g.id, id), eq(g.workspaceId, workspaceId))).run();
  } else {
    db.insert(g).values({ ...v, workspaceId, sortOrder: Date.now() % 1e9 }).run();
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  db.delete(g).where(and(eq(g.id, id), eq(g.workspaceId, workspaceId))).run();
  revalidatePath("/", "layout");
  return { ok: true };
}
