import "server-only";
import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { habitPercent } from "@/lib/calc";
import { eachDay, monthRange, today, yearRange, type Range } from "@/lib/dates";

const h = schema.habits;
const l = schema.habitLogs;

export function listHabits(workspaceId: string, includeInactive = false) {
  const parts = [eq(h.workspaceId, workspaceId)];
  if (!includeInactive) parts.push(eq(h.isActive, true));
  return db.select().from(h).where(and(...parts)).orderBy(asc(h.sortOrder)).all();
}

/** Set of "habitId|date" ticks in range. */
export function ticksInRange(habitIds: string[], r: Range): Set<string> {
  if (!habitIds.length) return new Set();
  const rows = db
    .select({ habitId: l.habitId, logDate: l.logDate })
    .from(l)
    .where(and(inArray(l.habitId, habitIds), gte(l.logDate, r.from), lte(l.logDate, r.to)))
    .all();
  return new Set(rows.map((r) => `${r.habitId}|${r.logDate}`));
}

/** Per-habit tick counts in range. */
export function countsInRange(habitIds: string[], r: Range): Record<string, number> {
  if (!habitIds.length) return {};
  const rows = db
    .select({ habitId: l.habitId, n: sql<number>`count(*)` })
    .from(l)
    .where(and(inArray(l.habitId, habitIds), gte(l.logDate, r.from), lte(l.logDate, r.to)))
    .groupBy(l.habitId)
    .all();
  return Object.fromEntries(rows.map((r) => [r.habitId, r.n]));
}

/** Days elapsed in range up to today (future days don't count against you). */
function elapsedDays(r: Range): number {
  const t = today();
  if (r.from > t) return 0;
  return eachDay({ from: r.from, to: r.to < t ? r.to : t }).length;
}

export function summary(workspaceId: string, r: Range) {
  const habits = listHabits(workspaceId);
  const ids = habits.map((x) => x.id);
  const counts = countsInRange(ids, r);
  const days = elapsedDays(r);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return {
    habits,
    counts,
    days,
    total,
    pct: habitPercent(total, habits.length, days),
  };
}

export function monthView(workspaceId: string, year: number, month: number) {
  const r = monthRange(year, month);
  const habits = listHabits(workspaceId);
  const ids = habits.map((x) => x.id);
  return {
    habits,
    days: eachDay(r),
    ticks: [...ticksInRange(ids, r)],
    month: summary(workspaceId, r),
    year: summary(workspaceId, yearRange(year)),
  };
}

export function todayView(workspaceId: string) {
  const t = today();
  const habits = listHabits(workspaceId);
  const ticks = ticksInRange(
    habits.map((x) => x.id),
    { from: t, to: t },
  );
  const done = habits.filter((x) => ticks.has(`${x.id}|${t}`)).length;
  return {
    date: t,
    habits: habits.map((x) => ({ ...x, done: ticks.has(`${x.id}|${t}`) })),
    pct: habitPercent(done, habits.length, 1),
  };
}

export function listGoals(workspaceId: string, year: number) {
  return db
    .select()
    .from(schema.goals)
    .where(and(eq(schema.goals.workspaceId, workspaceId), eq(schema.goals.year, year)))
    .orderBy(asc(schema.goals.sortOrder))
    .all();
}
