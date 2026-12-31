"use server";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireSession } from "@/lib/auth";
import { documentTotals, invoiceStatus } from "@/lib/calc";
import { suggestDocNumber } from "@/lib/data/documents";
import { getMasters } from "@/lib/data/workspace";
import { today } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { ESTIMATE_STATUSES } from "@/db/schema";
import {
  documentSchema,
  fieldErrors,
  paymentSchema,
  type ActionResult,
  type DocumentInput,
} from "@/lib/validators";

const d = schema.documents;
const it = schema.documentItems;
const p = schema.payments;
const t = schema.transactions;

function ownDoc(workspaceId: string, id: string) {
  return db.select().from(d).where(and(eq(d.id, id), eq(d.workspaceId, workspaceId))).get();
}

function upsertClient(workspaceId: string, v: DocumentInput) {
  const c = schema.clients;
  const existing = db
    .select()
    .from(c)
    .where(and(eq(c.workspaceId, workspaceId), eq(c.name, v.clientName)))
    .get();
  const details = {
    phone: v.clientPhone || existing?.phone || null,
    address: v.clientAddress || existing?.address || null,
    gstin: v.clientGstin || existing?.gstin || null,
  };
  if (existing) {
    db.update(c).set(details).where(eq(c.id, existing.id)).run();
    return existing.id;
  }
  return db.insert(c).values({ workspaceId, name: v.clientName, ...details }).returning({ id: c.id }).get().id;
}

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function saveDocument(input: unknown): Promise<ActionResult<{ id: string }>> {
  const { workspaceId } = await requireSession();
  const parsed = documentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields", fields: fieldErrors(parsed.error) };
  const v = parsed.data;
  const totals = documentTotals(v.items);

  const clash = db
    .select({ id: d.id })
    .from(d)
    .where(and(eq(d.workspaceId, workspaceId), eq(d.docType, v.docType), eq(d.docNumber, v.docNumber)))
    .get();
  if (clash && clash.id !== v.id) {
    return { ok: false, error: `Number ${v.docNumber} is already used`, fields: { docNumber: "Already used" } };
  }

  const id = db.transaction(() => {
    const clientId = upsertClient(workspaceId, v);
    const values = {
      docNumber: v.docNumber,
      docDate: v.docDate,
      clientId,
      clientName: v.clientName,
      clientPhone: v.clientPhone || null,
      clientAddress: v.clientAddress || null,
      clientGstin: v.clientGstin || null,
      notes: v.notes || null,
      totalSelling: totals.selling,
      totalPurchase: totals.purchase,
    };
    let docId = v.id;
    if (docId) {
      const existing = ownDoc(workspaceId, docId);
      if (!existing || existing.docType !== v.docType) throw new Error("Document not found");
      const status = v.docType === "INVOICE" ? invoiceStatus(totals.selling, existing.amountPaid) : existing.status;
      db.update(d).set({ ...values, status }).where(eq(d.id, docId)).run();
      db.delete(it).where(eq(it.documentId, docId)).run();
    } else {
      docId = db
        .insert(d)
        .values({
          ...values,
          workspaceId,
          docType: v.docType,
          status: v.docType === "INVOICE" ? "UNPAID" : "DRAFT",
        })
        .returning({ id: d.id })
        .get().id;
    }
    db.insert(it)
      .values(
        v.items.map((x, i) => ({
          documentId: docId!,
          itemType: x.itemType,
          description: x.description,
          qty: x.qty,
          purchaseRate: x.itemType === "PRODUCT" ? x.purchaseRate : 0,
          sellingRate: x.sellingRate,
          sortOrder: i,
        })),
      )
      .run();
    return docId!;
  });

  revalidateAll();
  const label = v.docType === "INVOICE" ? "Invoice" : "Estimate";
  return {
    ok: true,
    data: { id },
    message:
      v.docType === "INVOICE" && totals.purchase > 0
        ? `${label} saved • Profit ${formatINR(totals.profit)}`
        : `${label} saved • ${formatINR(totals.selling)}`,
  };
}

export async function deleteDocument(id: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const doc = ownDoc(workspaceId, id);
  if (!doc) return { ok: false, error: "Not found" };
  const now = Date.now();
  db.transaction(() => {
    db.update(d).set({ deletedAt: now }).where(eq(d.id, id)).run();
    // Hide this invoice's payment entries from the ledger too.
    db.update(t)
      .set({ deletedAt: now })
      .where(and(eq(t.linkedDocumentId, id), isNotNull(t.linkedPaymentId)))
      .run();
  });
  revalidateAll();
  return { ok: true };
}

export async function restoreDocument(id: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const doc = ownDoc(workspaceId, id);
  if (!doc) return { ok: false, error: "Not found" };
  db.transaction(() => {
    db.update(d).set({ deletedAt: null }).where(eq(d.id, id)).run();
    db.update(t)
      .set({ deletedAt: null })
      .where(and(eq(t.linkedDocumentId, id), isNotNull(t.linkedPaymentId)))
      .run();
  });
  revalidateAll();
  return { ok: true };
}

export async function setEstimateStatus(id: string, status: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const doc = ownDoc(workspaceId, id);
  if (!doc || doc.docType !== "ESTIMATE") return { ok: false, error: "Not found" };
  if (!(ESTIMATE_STATUSES as readonly string[]).includes(status) || status === "CONVERTED") {
    return { ok: false, error: "Invalid status" };
  }
  if (doc.status === "CONVERTED") return { ok: false, error: "Already converted to an invoice" };
  db.update(d).set({ status }).where(eq(d.id, id)).run();
  revalidateAll();
  return { ok: true };
}

/** 1-click: copies an estimate into a new UNPAID invoice. */
export async function convertEstimate(id: string): Promise<ActionResult<{ id: string }>> {
  const { workspaceId } = await requireSession();
  const est = ownDoc(workspaceId, id);
  if (!est || est.docType !== "ESTIMATE" || est.deletedAt) return { ok: false, error: "Estimate not found" };
  if (est.convertedToId) return { ok: true, data: { id: est.convertedToId } };

  const items = db.select().from(it).where(eq(it.documentId, id)).all();
  const number = suggestDocNumber(workspaceId, "INVOICE");
  const invId = db.transaction(() => {
    const inv = db
      .insert(d)
      .values({
        workspaceId,
        docType: "INVOICE",
        docNumber: number,
        clientId: est.clientId,
        clientName: est.clientName,
        clientPhone: est.clientPhone,
        clientAddress: est.clientAddress,
        clientGstin: est.clientGstin,
        docDate: today(),
        status: "UNPAID",
        notes: est.notes,
        totalSelling: est.totalSelling,
        totalPurchase: est.totalPurchase,
        convertedFromId: est.id,
      })
      .returning({ id: d.id })
      .get();
    if (items.length) {
      db.insert(it)
        .values(items.map(({ id: _id, documentId: _doc, ...x }) => ({ ...x, documentId: inv.id })))
        .run();
    }
    db.update(d).set({ status: "CONVERTED", convertedToId: inv.id }).where(eq(d.id, est.id)).run();
    return inv.id;
  });
  revalidateAll();
  return { ok: true, data: { id: invId }, message: `Converted to invoice ${number}` };
}

function recomputePaid(docId: string) {
  const doc = db.select().from(d).where(eq(d.id, docId)).get()!;
  const paid = db
    .select({ amount: p.amount })
    .from(p)
    .where(eq(p.documentId, docId))
    .all()
    .reduce((a, b) => a + b.amount, 0);
  db.update(d)
    .set({ amountPaid: paid, status: invoiceStatus(doc.totalSelling, paid) })
    .where(eq(d.id, docId))
    .run();
}

/** Records a payment and the matching INCOME entry in the ledger. */
export async function addPayment(input: unknown): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const doc = ownDoc(workspaceId, v.documentId);
  if (!doc || doc.docType !== "INVOICE" || doc.deletedAt) return { ok: false, error: "Invoice not found" };
  const balance = doc.totalSelling - doc.amountPaid;
  if (v.amount > balance) return { ok: false, error: `Balance due is only ${formatINR(balance)}` };

  const { categories } = getMasters(workspaceId);
  const category =
    categories.find((c) => c.name === "Service Income")?.name ??
    categories.find((c) => /income|sales/i.test(c.name))?.name ??
    categories[0]?.name ??
    "Income";

  db.transaction(() => {
    const pay = db
      .insert(p)
      .values({ documentId: doc.id, amount: v.amount, payDate: v.payDate, bankMode: v.bankMode })
      .returning({ id: p.id })
      .get();
    const tx = db
      .insert(t)
      .values({
        workspaceId,
        txDate: v.payDate,
        description: `Payment ${doc.docNumber} • ${doc.clientName}`,
        category,
        type: "INCOME",
        amount: v.amount,
        bankMode: v.bankMode,
        linkedDocumentId: doc.id,
        linkedPaymentId: pay.id,
      })
      .returning({ id: t.id })
      .get();
    db.update(p).set({ transactionId: tx.id }).where(eq(p.id, pay.id)).run();
    recomputePaid(doc.id);
  });
  revalidateAll();
  const fully = v.amount === balance;
  return { ok: true, message: `${fully ? "Paid in full" : "Payment saved"} • ${formatINR(v.amount)} added to ledger` };
}

export async function deletePayment(paymentId: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const pay = db.select().from(p).where(eq(p.id, paymentId)).get();
  if (!pay || !ownDoc(workspaceId, pay.documentId)) return { ok: false, error: "Payment not found" };
  db.transaction(() => {
    if (pay.transactionId) db.delete(t).where(inArray(t.id, [pay.transactionId])).run();
    db.delete(p).where(eq(p.id, paymentId)).run();
    recomputePaid(pay.documentId);
  });
  revalidateAll();
  return { ok: true, message: "Payment removed" };
}
