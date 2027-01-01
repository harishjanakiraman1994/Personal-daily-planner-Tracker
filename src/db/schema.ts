import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/**
 * Money columns are INTEGER paise (₹1 = 100). Dates are TEXT 'YYYY-MM-DD'.
 * Every top-level table carries workspace_id so the app can become multi-tenant.
 */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export type WorkspaceSettings = {
  businessName: string;
  tagline?: string;
  address?: string;
  phone?: string;
  email?: string;
  pan?: string;
  gstin?: string;
  bankDetails?: string;
  terms?: string;
  upiId?: string;
  invoicePrefix: string; // supports {YYYY}
  estimatePrefix: string;
  headerLogo?: string; // file name in uploads dir
  footerLogo?: string;
  upiQr?: string;
};

export const workspaces = sqliteTable("workspaces", {
  id: id(),
  name: text("name").notNull(),
  currency: text("currency").notNull().default("INR"),
  settings: text("settings", { mode: "json" }).$type<WorkspaceSettings>().notNull(),
  pinHash: text("pin_hash"),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: integer("locked_until").notNull().default(0),
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: createdAt(),
});

export const masters = sqliteTable(
  "masters",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["CATEGORY", "BANK"] }).notNull(),
    name: text("name").notNull(),
    tone: text("tone").notNull().default("slate"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("masters_ws_kind_name").on(t.workspaceId, t.kind, t.name)],
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    txDate: text("tx_date").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    type: text("type", { enum: ["INCOME", "EXPENSE"] }).notNull(),
    amount: integer("amount").notNull(),
    bankMode: text("bank_mode").notNull(),
    linkedDocumentId: text("linked_document_id"),
    linkedPaymentId: text("linked_payment_id"),
    deletedAt: integer("deleted_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("tx_ws_date").on(t.workspaceId, t.txDate),
    check("tx_amount_pos", sql`${t.amount} >= 0`),
  ],
);

export const clients = sqliteTable(
  "clients",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    address: text("address"),
    gstin: text("gstin"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("clients_ws_name").on(t.workspaceId, t.name)],
);

export const ESTIMATE_STATUSES = ["DRAFT", "SENT", "APPROVED", "REJECTED", "CONVERTED"] as const;
export const INVOICE_STATUSES = ["UNPAID", "PARTIAL", "PAID"] as const;

export const documents = sqliteTable(
  "documents",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    docType: text("doc_type", { enum: ["ESTIMATE", "INVOICE"] }).notNull(),
    docNumber: text("doc_number").notNull(),
    clientId: text("client_id").references(() => clients.id, { onDelete: "set null" }),
    clientName: text("client_name").notNull(),
    clientPhone: text("client_phone"),
    clientAddress: text("client_address"),
    clientGstin: text("client_gstin"),
    docDate: text("doc_date").notNull(),
    status: text("status").notNull(),
    notes: text("notes"),
    totalSelling: integer("total_selling").notNull().default(0),
    totalPurchase: integer("total_purchase").notNull().default(0),
    totalProfit: integer("total_profit").generatedAlwaysAs(
      sql`total_selling - total_purchase`,
      { mode: "stored" },
    ),
    amountPaid: integer("amount_paid").notNull().default(0),
    convertedFromId: text("converted_from_id"),
    convertedToId: text("converted_to_id"),
    deletedAt: integer("deleted_at"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("docs_ws_type_number").on(t.workspaceId, t.docType, t.docNumber),
    index("docs_ws_date").on(t.workspaceId, t.docDate),
    check(
      "docs_status_by_type",
      sql`(${t.docType} = 'ESTIMATE' AND ${t.status} IN ('DRAFT','SENT','APPROVED','REJECTED','CONVERTED'))
       OR (${t.docType} = 'INVOICE' AND ${t.status} IN ('UNPAID','PARTIAL','PAID'))`,
    ),
  ],
);

export const documentItems = sqliteTable("document_items", {
  id: id(),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  itemType: text("item_type", { enum: ["SERVICE", "PRODUCT"] }).notNull(),
  description: text("description").notNull(),
  qty: real("qty").notNull().default(1),
  purchaseRate: integer("purchase_rate").notNull().default(0), // internal only
  sellingRate: integer("selling_rate").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const payments = sqliteTable("payments", {
  id: id(),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  payDate: text("pay_date").notNull(),
  bankMode: text("bank_mode").notNull(),
  transactionId: text("transaction_id"),
  createdAt: createdAt(),
});

export const habits = sqliteTable("habits", {
  id: id(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  icon: text("icon").notNull(),
  label: text("label").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

/** A row exists = habit done that day. */
export const habitLogs = sqliteTable(
  "habit_logs",
  {
    id: id(),
    habitId: text("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    logDate: text("log_date").notNull(),
  },
  (t) => [uniqueIndex("habit_logs_unique").on(t.habitId, t.logDate)],
);

export const goals = sqliteTable("goals", {
  id: id(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  label: text("label").notNull(),
  kind: text("kind", { enum: ["REVENUE", "PROFIT", "HABIT", "CUSTOM"] }).notNull(),
  target: integer("target").notNull(), // paise for money, % for HABIT, number for CUSTOM
  current: integer("current").notNull().default(0), // CUSTOM only
  sortOrder: integer("sort_order").notNull().default(0),
});

export type Transaction = typeof transactions.$inferSelect;
export type Document = typeof documents.$inferSelect;
export type DocumentItem = typeof documentItems.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Habit = typeof habits.$inferSelect;
export type Goal = typeof goals.$inferSelect;
export type Master = typeof masters.$inferSelect;
export type Client = typeof clients.$inferSelect;
