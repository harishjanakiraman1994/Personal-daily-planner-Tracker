import "server-only";
import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { percent } from "@/lib/money";
import { eachDay, yearRange, type Range } from "@/lib/dates";
import { invoiceTotals } from "./documents";
import { summary } from "./habits";
import { totalsForRange } from "./transactions";
import type { Goal } from "@/db/schema";

const d = schema.documents;
const it = schema.documentItems;
const t = schema.transactions;

const invoiceWhere = (ws: string, r: Range) =>
  and(eq(d.workspaceId, ws), eq(d.docType, "INVOICE"), isNull(d.deletedAt), gte(d.docDate, r.from), lte(d.docDate, r.to));

export function itemProfit(workspaceId: string, r: Range) {
  const rows = db
    .select({
      description: it.description,
      itemType: it.itemType,
      qty: sql<number>`sum(${it.qty})`,
      sales: sql<number>`sum(round(${it.qty} * ${it.sellingRate}))`,
      cost: sql<number>`sum(case when ${it.itemType}='PRODUCT' then round(${it.qty} * ${it.purchaseRate}) else 0 end)`,
    })
    .from(it)
    .innerJoin(d, eq(d.id, it.documentId))
    .where(invoiceWhere(workspaceId, r))
    .groupBy(sql`lower(${it.description})`, it.itemType)
    .all();
  return rows
    .map((x) => ({ ...x, profit: x.sales - x.cost, margin: percent(x.sales - x.cost, x.sales) }))
    .sort((a, b) => b.profit - a.profit);
}

export function clientProfit(workspaceId: string, r: Range) {
  const rows = db
    .select({
      client: d.clientName,
      invoices: sql<number>`count(*)`,
      sales: sql<number>`sum(${d.totalSelling})`,
      profit: sql<number>`sum(${d.totalProfit})`,
      due: sql<number>`sum(${d.totalSelling} - ${d.amountPaid})`,
    })
    .from(d)
    .where(invoiceWhere(workspaceId, r))
    .groupBy(sql`lower(${d.clientName})`)
    .orderBy(desc(sql`sum(${d.totalProfit})`))
    .all();
  return rows.map((x) => ({ ...x, margin: percent(x.profit, x.sales) }));
}

export function monthlyPL(workspaceId: string, r: Range) {
  const cash = db
    .select({
      month: sql<string>`substr(${t.txDate},1,7)`,
      income: sql<number>`coalesce(sum(case when ${t.type}='INCOME' then ${t.amount} end),0)`,
      expense: sql<number>`coalesce(sum(case when ${t.type}='EXPENSE' then ${t.amount} end),0)`,
    })
    .from(t)
    .where(and(eq(t.workspaceId, workspaceId), isNull(t.deletedAt), gte(t.txDate, r.from), lte(t.txDate, r.to)))
    .groupBy(sql`substr(${t.txDate},1,7)`)
    .all();
  const inv = db
    .select({
      month: sql<string>`substr(${d.docDate},1,7)`,
      sales: sql<number>`sum(${d.totalSelling})`,
      profit: sql<number>`sum(${d.totalProfit})`,
    })
    .from(d)
    .where(invoiceWhere(workspaceId, r))
    .groupBy(sql`substr(${d.docDate},1,7)`)
    .all();

  const months = [...new Set(eachDay(r).map((x) => x.slice(0, 7)))];
  const c = new Map(cash.map((x) => [x.month, x]));
  const i = new Map(inv.map((x) => [x.month, x]));
  return months.map((m) => {
    const income = c.get(m)?.income ?? 0;
    const expense = c.get(m)?.expense ?? 0;
    return {
      month: m,
      income,
      expense,
      net: income - expense,
      sales: i.get(m)?.sales ?? 0,
      profit: i.get(m)?.profit ?? 0,
    };
  });
}

/** Goal progress: REVENUE = ledger income, PROFIT = invoice profit, HABIT = yearly %. */
export function goalProgress(workspaceId: string, goals: Goal[]) {
  if (!goals.length) return [];
  const cache = new Map<number, { income: number; profit: number; habit: number }>();
  const forYear = (y: number) => {
    if (!cache.has(y)) {
      const r = yearRange(y);
      cache.set(y, {
        income: totalsForRange(workspaceId, r).income,
        profit: invoiceTotals(workspaceId, r).profit,
        habit: summary(workspaceId, r).pct,
      });
    }
    return cache.get(y)!;
  };
  return goals.map((g) => {
    const y = forYear(g.year);
    const current =
      g.kind === "REVENUE" ? y.income : g.kind === "PROFIT" ? y.profit : g.kind === "HABIT" ? y.habit : g.current;
    return { ...g, current, pct: Math.min(100, Math.round(percent(current, g.target, 0))) };
  });
}
