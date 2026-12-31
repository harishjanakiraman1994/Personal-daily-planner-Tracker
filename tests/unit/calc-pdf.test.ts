import { describe, expect, it } from "vitest";
import {
  documentTotals,
  habitPercent,
  habitTone,
  invoiceStatus,
  lineProfit,
  nextDocNumber,
  suggestCategory,
} from "@/lib/calc";
import { toPdfData } from "@/lib/pdf-data";
import type { WorkspaceSettings } from "@/db/schema";

describe("invoice profit maths", () => {
  // The blueprint example: ₹15,000 sale, ₹9,500 cost → ₹5,500 profit (36.7%)
  const items = [
    { itemType: "PRODUCT" as const, qty: 2, purchaseRate: 3000_00, sellingRate: 4500_00 },
    { itemType: "PRODUCT" as const, qty: 1, purchaseRate: 3500_00, sellingRate: 4000_00 },
    { itemType: "SERVICE" as const, qty: 1, purchaseRate: 999_00, sellingRate: 2000_00 },
  ];

  it("totals selling, purchase and profit", () => {
    const t = documentTotals(items);
    expect(t.selling).toBe(15000_00);
    expect(t.purchase).toBe(9500_00); // service purchase rate ignored
    expect(t.profit).toBe(5500_00);
    expect(t.margin).toBe(36.7);
  });

  it("line profit is (selling − purchase) × qty for products, full selling for services", () => {
    expect(lineProfit(items[0])).toBe(3000_00);
    expect(lineProfit(items[2])).toBe(2000_00);
  });

  it("empty document is zero", () => {
    expect(documentTotals([])).toEqual({ selling: 0, purchase: 0, profit: 0, margin: 0 });
  });
});

describe("invoice status from payments", () => {
  it("unpaid / partial / paid", () => {
    expect(invoiceStatus(1000, 0)).toBe("UNPAID");
    expect(invoiceStatus(1000, 400)).toBe("PARTIAL");
    expect(invoiceStatus(1000, 1000)).toBe("PAID");
    expect(invoiceStatus(1000, 1200)).toBe("PAID");
  });
});

describe("habits", () => {
  it("percent over habits × days", () => {
    expect(habitPercent(3, 5, 1)).toBe(60);
    expect(habitPercent(5, 5, 1)).toBe(100);
    expect(habitPercent(0, 5, 0)).toBe(0);
    expect(habitPercent(100, 5, 31)).toBe(65);
  });
  it("tone: red < 50, amber 50–99, green 100", () => {
    expect(habitTone(49)).toBe("expense");
    expect(habitTone(50)).toBe("warn");
    expect(habitTone(99)).toBe("warn");
    expect(habitTone(100)).toBe("income");
  });
});

describe("document numbering", () => {
  it("continues the highest number for the prefix and year", () => {
    expect(nextDocNumber("INV-{YYYY}-", [], 2026)).toBe("INV-2026-0001");
    expect(nextDocNumber("INV-{YYYY}-", ["INV-2026-0001", "INV-2026-0009", "INV-2025-0050"], 2026)).toBe("INV-2026-0010");
    expect(nextDocNumber("INV-{YYYY}-", ["INV-2026-custom"], 2026)).toBe("INV-2026-0001");
  });
});

describe("category suggestion", () => {
  const history = [
    { description: "Swiggy dinner", category: "Food/Restaurant" },
    { description: "Petrol", category: "Fuel" },
  ];
  it("matches exact then prefix, case-insensitive", () => {
    expect(suggestCategory("petrol", history)).toBe("Fuel");
    expect(suggestCategory("Swig", history)).toBe("Food/Restaurant");
    expect(suggestCategory("Rent", history)).toBeUndefined();
    expect(suggestCategory("  ", history)).toBeUndefined();
  });
});

describe("PDF data never contains internal purchase values", () => {
  const settings: WorkspaceSettings = {
    businessName: "Acme",
    invoicePrefix: "INV-",
    estimatePrefix: "EST-",
    upiId: "acme@okhdfc",
  };
  const doc = {
    docType: "INVOICE" as const,
    docNumber: "INV-2026-0001",
    docDate: "2026-12-31",
    status: "PARTIAL",
    clientName: "Ravi",
    clientPhone: null,
    clientAddress: null,
    clientGstin: null,
    notes: null,
    totalSelling: 15000_00,
    amountPaid: 5000_00,
  };
  const items = [{ itemType: "PRODUCT", description: "Router", qty: 2, purchaseRate: 3123_45, sellingRate: 4500_00 }];

  it("drops purchase rates and profit entirely", () => {
    const data = toPdfData(doc, items, settings);
    const json = JSON.stringify(data);
    expect(json).not.toContain("purchase");
    expect(json).not.toContain("3,123.45");
    expect(json).not.toContain("312345");
    expect(json).not.toMatch(/profit/i);
    expect(Object.keys(data.items[0]).sort()).toEqual(["amount", "description", "n", "qty", "rate"]);
  });

  it("shows paid / balance and UPI for partially paid invoices", () => {
    const data = toPdfData(doc, items, settings);
    expect(data.total).toBe("₹15,000.00");
    expect(data.paid).toBe("₹5,000.00");
    expect(data.balance).toBe("₹10,000.00");
    expect(data.upiId).toBe("acme@okhdfc");
    expect(data.balancePaise).toBe(10000_00);
  });

  it("estimates have no payment block or UPI", () => {
    const data = toPdfData({ ...doc, docType: "ESTIMATE", status: "SENT", amountPaid: 0 }, items, settings);
    expect(data.title).toBe("ESTIMATE");
    expect(data.paid).toBeUndefined();
    expect(data.upiId).toBeUndefined();
  });

  it("is titled TAX INVOICE only with a GSTIN", () => {
    expect(toPdfData(doc, items, settings).title).toBe("INVOICE");
    expect(toPdfData(doc, items, { ...settings, gstin: "29ABCDE1234F1Z5" }).title).toBe("TAX INVOICE");
  });
});
