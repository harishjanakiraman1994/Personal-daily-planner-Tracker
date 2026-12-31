/**
 * Builds the *only* data the PDF renderer sees. Purchase rates and profit are
 * deliberately left out here, so they can never reach a client-facing PDF.
 */
import type { WorkspaceSettings } from "@/db/schema";
import { fmtDate } from "./dates";
import { formatINR, lineTotal } from "./money";

type SourceDoc = {
  docType: "INVOICE" | "ESTIMATE";
  docNumber: string;
  docDate: string;
  status: string;
  clientName: string;
  clientPhone: string | null;
  clientAddress: string | null;
  clientGstin: string | null;
  notes: string | null;
  totalSelling: number;
  amountPaid: number;
};
type SourceItem = { description: string; qty: number; sellingRate: number; itemType: string; purchaseRate?: number };

export type PdfData = {
  title: string;
  number: string;
  date: string;
  business: {
    name: string;
    tagline?: string;
    address?: string;
    phone?: string;
    email?: string;
    gstin?: string;
    pan?: string;
  };
  client: { name: string; phone?: string; address?: string; gstin?: string };
  items: { n: number; description: string; qty: string; rate: string; amount: string }[];
  total: string;
  paid?: string;
  balance?: string;
  notes?: string;
  terms?: string;
  bankDetails?: string;
  upiId?: string;
  balancePaise: number;
};

export function toPdfData(doc: SourceDoc, items: SourceItem[], s: WorkspaceSettings): PdfData {
  const isInvoice = doc.docType === "INVOICE";
  const balance = doc.totalSelling - doc.amountPaid;
  return {
    title: isInvoice ? (s.gstin ? "TAX INVOICE" : "INVOICE") : "ESTIMATE",
    number: doc.docNumber,
    date: fmtDate(doc.docDate),
    business: {
      name: s.businessName,
      tagline: s.tagline || undefined,
      address: s.address || undefined,
      phone: s.phone || undefined,
      email: s.email || undefined,
      gstin: s.gstin || undefined,
      pan: s.pan || undefined,
    },
    client: {
      name: doc.clientName,
      phone: doc.clientPhone || undefined,
      address: doc.clientAddress || undefined,
      gstin: doc.clientGstin || undefined,
    },
    // Only selling-side values. Never spread the source item here.
    items: items.map((i, idx) => ({
      n: idx + 1,
      description: i.description,
      qty: String(i.qty),
      rate: formatINR(i.sellingRate),
      amount: formatINR(lineTotal(i.qty, i.sellingRate)),
    })),
    total: formatINR(doc.totalSelling),
    paid: isInvoice && doc.amountPaid > 0 ? formatINR(doc.amountPaid) : undefined,
    balance: isInvoice && doc.amountPaid > 0 ? formatINR(balance) : undefined,
    notes: doc.notes || undefined,
    terms: s.terms || undefined,
    bankDetails: s.bankDetails || undefined,
    upiId: isInvoice && balance > 0 ? s.upiId || undefined : undefined,
    balancePaise: isInvoice ? balance : 0,
  };
}
