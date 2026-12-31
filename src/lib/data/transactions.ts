import "server-only";
import { and, desc, eq, gte, isNull, like, lte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { isISODate, type Range } from "@/lib/dates";

const t = schema.transactions;

export type TxFilters = {
  from?: string;
  to?: string;
  type?: "INCOME" | "EXPENSE";
  category?: string;
  bank?: string;
  q?: string;
};

export function parseTxFilters(sp: Record<string, string | string[] | undefined>): TxFilters {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const type = s("type");
  return {
    from: isISODate(s("from")) ? s("from") : undefined,
    to: isISODate(s("to")) ? s("to") : undefined,
    type: type === "INCOME" || type === "EXPENSE" ? type : undefined,
    category: s("category") || undefined,
    bank: s("bank") || undefined,
    q: s("q")?.trim() || undefined,
  };
}

function where(workspaceId: string, f: TxFilters): SQL {
  const parts: SQL[] = [eq(t.workspaceId, workspaceId), isNull(t.deletedAt)];
  if (f.from) parts.push(gte(t.txDate, f.from));
  if (f.to) parts.push(lte(t.txDate, f.to));
  if (f.type) parts.push(eq(t.type, f.type));
  if (f.category) parts.push(eq(t.category, f.category));
  if (f.bank) parts.push(eq(t.bankMode, f.bank));
  if (f.q) parts.push(like(t.description, `%${f.q}%`));
  return and(...parts)!;
}

export function listTransactions(workspaceId: string, f: TxFilters, limit = 500) {
  return db
    .select()
    .from(t)
    .where(where(workspaceId, f))
    .orderBy(desc(t.txDate), desc(t.createdAt))
    .limit(limit)
    .all();
}

export function totals(workspaceId: string, f: TxFilters) {
  const row = db
    .select({
      income: sql<number>`coalesce(sum(case when ${t.type}='INCOME' then ${t.amount} end),0)`,
      expense: sql<number>`coalesce(sum(case when ${t.type}='EXPENSE' then ${t.amount} end),0)`,
      count: sql<number>`count(*)`,
    })
    .from(t)
    .where(where(workspaceId, f))
    .get()!;
  return { ...row, net: row.income - row.expense };
}

export function totalsForRange(workspaceId: string, r: Range) {
  return totals(workspaceId, { from: r.from, to: r.to });
}

/** Recent distinct descriptions + category for autocomplete and category suggestion. */
export function descriptionHistory(workspaceId: string, limit = 300) {
  return db
    .select({
      description: t.description,
      category: t.category,
      type: t.type,
      bankMode: t.bankMode,
      // SQLite: with max() in the select list, bare columns come from the latest row.
      latest: sql<number>`max(${t.createdAt})`.as("latest"),
    })
    .from(t)
    .where(and(eq(t.workspaceId, workspaceId), isNull(t.deletedAt)))
    .groupBy(sql`lower(${t.description})`)
    .orderBy(desc(sql`latest`))
    .limit(limit)
    .all();
}

/** Monthly income/expense for the given 'YYYY-MM' months. */
export function monthlyCashflow(workspaceId: string, months: string[]) {
  if (!months.length) return [];
  const rows = db
    .select({
      month: sql<string>`substr(${t.txDate},1,7)`,
      income: sql<number>`coalesce(sum(case when ${t.type}='INCOME' then ${t.amount} end),0)`,
      expense: sql<number>`coalesce(sum(case when ${t.type}='EXPENSE' then ${t.amount} end),0)`,
    })
    .from(t)
    .where(
      and(
        eq(t.workspaceId, workspaceId),
        isNull(t.deletedAt),
        gte(t.txDate, `${months[0]}-01`),
        lte(t.txDate, `${months[months.length - 1]}-31`),
      ),
    )
    .groupBy(sql`substr(${t.txDate},1,7)`)
    .all();
  const map = new Map(rows.map((r) => [r.month, r]));
  return months.map((m) => ({
    month: m,
    income: map.get(m)?.income ?? 0,
    expense: map.get(m)?.expense ?? 0,
  }));
}
