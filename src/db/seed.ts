import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

export const DEFAULT_CATEGORIES: [string, string][] = [
  ["Service Income", "green"],
  ["Product Sales", "green"],
  ["Food/Restaurant", "orange"],
  ["Groceries", "orange"],
  ["Travel", "sky"],
  ["Fuel", "sky"],
  ["Product Purchase", "amber"],
  ["Rent", "violet"],
  ["Bills & Recharge", "violet"],
  ["Salary", "pink"],
  ["Shopping", "pink"],
  ["Health", "rose"],
  ["Other", "slate"],
];

export const DEFAULT_BANKS: [string, string][] = [
  ["UPI", "indigo"],
  ["Cash", "green"],
  ["HDFC", "sky"],
  ["ICICI", "orange"],
  ["Card", "violet"],
];

export const DEFAULT_HABITS: [string, string][] = [
  ["🧿", "Focus"],
  ["🤖", "Build/AI"],
  ["🩸", "Health"],
  ["🔮", "Mindset"],
  ["🗾", "Skill"], // flag emoji render as letters on Windows
];

export function seedIfEmpty(db: BetterSQLite3Database<typeof schema>) {
  const existing = db.select({ id: schema.workspaces.id }).from(schema.workspaces).limit(1).all();
  if (existing.length) return;

  db.transaction((tx) => {
    const [ws] = tx
      .insert(schema.workspaces)
      .values({
        name: "My Business",
        settings: {
          businessName: "My Business",
          invoicePrefix: "INV-{YYYY}-",
          estimatePrefix: "EST-{YYYY}-",
          terms: "Thank you for your business.",
        },
      })
      .returning()
      .all();

    tx.insert(schema.masters)
      .values([
        ...DEFAULT_CATEGORIES.map(([name, tone], i) => ({
          workspaceId: ws.id,
          kind: "CATEGORY" as const,
          name,
          tone,
          sortOrder: i,
        })),
        ...DEFAULT_BANKS.map(([name, tone], i) => ({
          workspaceId: ws.id,
          kind: "BANK" as const,
          name,
          tone,
          sortOrder: i,
        })),
      ])
      .run();

    tx.insert(schema.habits)
      .values(DEFAULT_HABITS.map(([icon, label], i) => ({ workspaceId: ws.id, icon, label, sortOrder: i })))
      .run();

    const year = new Date().getFullYear();
    tx.insert(schema.goals)
      .values([
        { workspaceId: ws.id, year, label: "Annual revenue", kind: "REVENUE", target: 10_00_000_00, sortOrder: 0 },
        { workspaceId: ws.id, year, label: "Invoice profit", kind: "PROFIT", target: 3_00_000_00, sortOrder: 1 },
        { workspaceId: ws.id, year, label: "Habit consistency", kind: "HABIT", target: 80, sortOrder: 2 },
      ])
      .run();
  });
}
