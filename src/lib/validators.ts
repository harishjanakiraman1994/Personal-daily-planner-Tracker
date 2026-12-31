import { z } from "zod";
import { isISODate } from "./dates";

const isoDate = z.string().refine(isISODate, "Pick a valid date");
const paise = z.number().int().min(0, "Amount can't be negative").max(1e13);

export const transactionSchema = z.object({
  id: z.string().optional(),
  txDate: isoDate,
  description: z.string().trim().min(1, "Add a short description").max(200),
  category: z.string().trim().min(1, "Pick a category"),
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: paise.refine((n) => n > 0, "Enter an amount"),
  bankMode: z.string().trim().min(1, "Pick a bank"),
});
export type TransactionInput = z.infer<typeof transactionSchema>;

export const itemSchema = z.object({
  itemType: z.enum(["SERVICE", "PRODUCT"]),
  description: z.string().trim().min(1, "Describe the item").max(300),
  qty: z.number().positive("Qty must be more than 0").max(1e7),
  purchaseRate: paise,
  sellingRate: paise,
});

export const documentSchema = z.object({
  id: z.string().optional(),
  docType: z.enum(["ESTIMATE", "INVOICE"]),
  docNumber: z.string().trim().min(1).max(40),
  docDate: isoDate,
  clientName: z.string().trim().min(1, "Add the client name").max(200),
  clientPhone: z.string().trim().max(30).optional().default(""),
  clientAddress: z.string().trim().max(500).optional().default(""),
  clientGstin: z.string().trim().max(20).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
  items: z.array(itemSchema).min(1, "Add at least one item"),
});
export type DocumentInput = z.infer<typeof documentSchema>;

export const paymentSchema = z.object({
  documentId: z.string(),
  amount: paise.refine((n) => n > 0, "Enter an amount"),
  payDate: isoDate,
  bankMode: z.string().trim().min(1),
});

export const pinSchema = z.string().regex(/^\d{4,6}$/, "PIN must be 4–6 digits");

export const habitSchema = z.object({
  id: z.string().optional(),
  icon: z.string().trim().min(1).max(16),
  label: z.string().trim().min(1).max(40),
});

export const goalSchema = z.object({
  id: z.string().optional(),
  year: z.number().int().min(2000).max(2100),
  label: z.string().trim().min(1).max(60),
  kind: z.enum(["REVENUE", "PROFIT", "HABIT", "CUSTOM"]),
  target: z.number().int().positive(),
  current: z.number().int().min(0).default(0),
});

/** Turns a ZodError into { field: message } for forms. */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    out[key] ??= issue.message;
  }
  return out;
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fields?: Record<string, string> };
