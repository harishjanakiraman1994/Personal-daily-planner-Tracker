import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { nextDocNumber } from "@/lib/calc";
import type { Range } from "@/lib/dates";
import { getWorkspace } from "./workspace";

const d = schema.documents;
const it = schema.documentItems;

export type DocType = "ESTIMATE" | "INVOICE";

export function listDocuments(workspaceId: string, docType: DocType, status?: string) {
  const parts = [eq(d.workspaceId, workspaceId), eq(d.docType, docType), isNull(d.deletedAt)];
  if (status) parts.push(eq(d.status, status));
  return db
    .select()
    .from(d)
    .where(and(...parts))
    .orderBy(desc(d.docDate), desc(d.createdAt))
    .limit(500)
    .all();
}

export function getDocument(workspaceId: string, id: string) {
  const doc = db
    .select()
    .from(d)
    .where(and(eq(d.workspaceId, workspaceId), eq(d.id, id), isNull(d.deletedAt)))
    .get();
  if (!doc) return null;
  const items = db.select().from(it).where(eq(it.documentId, id)).orderBy(asc(it.sortOrder)).all();
  const payments = db
    .select()
    .from(schema.payments)
    .where(eq(schema.payments.documentId, id))
    .orderBy(asc(schema.payments.payDate))
    .all();
  return { doc, items, payments };
}
export type FullDocument = NonNullable<ReturnType<typeof getDocument>>;

export function suggestDocNumber(workspaceId: string, docType: DocType, year = new Date().getFullYear()) {
  const settings = getWorkspace(workspaceId).settings;
  const prefix = docType === "INVOICE" ? settings.invoicePrefix : settings.estimatePrefix;
  const existing = db
    .select({ n: d.docNumber })
    .from(d)
    .where(and(eq(d.workspaceId, workspaceId), eq(d.docType, docType)))
    .all()
    .map((r) => r.n);
  return nextDocNumber(prefix || (docType === "INVOICE" ? "INV-" : "EST-"), existing, year);
}

/** Distinct past items with their latest rates, for autocomplete. */
export function itemHistory(workspaceId: string, limit = 300) {
  return db
    .select({
      description: it.description,
      itemType: it.itemType,
      purchaseRate: it.purchaseRate,
      sellingRate: it.sellingRate,
      // SQLite: with max() in the select list, bare columns come from the latest row.
      latest: sql<number>`max(${d.createdAt})`.as("latest"),
    })
    .from(it)
    .innerJoin(d, eq(d.id, it.documentId))
    .where(and(eq(d.workspaceId, workspaceId), isNull(d.deletedAt)))
    .groupBy(sql`lower(${it.description})`)
    .orderBy(desc(sql`latest`))
    .limit(limit)
    .all();
}

/** Invoice profit/sales in a date range (estimates never count). */
export function invoiceTotals(workspaceId: string, r: Range) {
  return db
    .select({
      selling: sql<number>`coalesce(sum(${d.totalSelling}),0)`,
      purchase: sql<number>`coalesce(sum(${d.totalPurchase}),0)`,
      profit: sql<number>`coalesce(sum(${d.totalProfit}),0)`,
      count: sql<number>`count(*)`,
    })
    .from(d)
    .where(
      and(
        eq(d.workspaceId, workspaceId),
        eq(d.docType, "INVOICE"),
        isNull(d.deletedAt),
        gte(d.docDate, r.from),
        lte(d.docDate, r.to),
      ),
    )
    .get()!;
}

/** Outstanding balance across all unpaid/partial invoices. */
export function pendingPayments(workspaceId: string) {
  return db
    .select({
      amount: sql<number>`coalesce(sum(${d.totalSelling} - ${d.amountPaid}),0)`,
      count: sql<number>`count(*)`,
    })
    .from(d)
    .where(
      and(
        eq(d.workspaceId, workspaceId),
        eq(d.docType, "INVOICE"),
        isNull(d.deletedAt),
        inArray(d.status, ["UNPAID", "PARTIAL"]),
      ),
    )
    .get()!;
}
