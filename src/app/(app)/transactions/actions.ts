"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireSession } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { fieldErrors, transactionSchema, type ActionResult } from "@/lib/validators";

const t = schema.transactions;

export async function saveTransaction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const { workspaceId } = await requireSession();
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields", fields: fieldErrors(parsed.error) };
  const { id, ...v } = parsed.data;

  let savedId = id;
  if (id) {
    const existing = db.select().from(t).where(and(eq(t.id, id), eq(t.workspaceId, workspaceId))).get();
    if (!existing) return { ok: false, error: "Entry not found" };
    if (existing.linkedPaymentId && (v.amount !== existing.amount || v.type !== existing.type)) {
      return { ok: false, error: "This entry comes from an invoice payment. Edit the payment on the invoice." };
    }
    db.update(t).set(v).where(eq(t.id, id)).run();
  } else {
    savedId = db.insert(t).values({ ...v, workspaceId }).returning({ id: t.id }).get().id;
  }
  revalidatePath("/", "layout");
  return { ok: true, data: { id: savedId! }, message: `Saved • ${v.category} ${formatINR(v.amount)}` };
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const row = db.select().from(t).where(and(eq(t.id, id), eq(t.workspaceId, workspaceId))).get();
  if (!row) return { ok: false, error: "Entry not found" };
  if (row.linkedPaymentId) {
    return { ok: false, error: "This entry comes from an invoice payment. Remove the payment on the invoice." };
  }
  db.update(t).set({ deletedAt: Date.now() }).where(eq(t.id, id)).run();
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function restoreTransaction(id: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  db.update(t)
    .set({ deletedAt: null })
    .where(and(eq(t.id, id), eq(t.workspaceId, workspaceId)))
    .run();
  revalidatePath("/", "layout");
  return { ok: true };
}
