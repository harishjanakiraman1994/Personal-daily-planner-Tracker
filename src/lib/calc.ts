/** Pure business maths. No I/O, so it is easy to unit test. */
import { lineTotal, percent } from "./money";

export type ItemInput = {
  itemType: "SERVICE" | "PRODUCT";
  qty: number;
  purchaseRate: number; // paise
  sellingRate: number; // paise
};

export function lineProfit(i: ItemInput): number {
  const cost = i.itemType === "PRODUCT" ? lineTotal(i.qty, i.purchaseRate) : 0;
  return lineTotal(i.qty, i.sellingRate) - cost;
}

export function documentTotals(items: ItemInput[]) {
  let selling = 0;
  let purchase = 0;
  for (const i of items) {
    selling += lineTotal(i.qty, i.sellingRate);
    // Services carry no purchase cost.
    if (i.itemType === "PRODUCT") purchase += lineTotal(i.qty, i.purchaseRate);
  }
  const profit = selling - purchase;
  return { selling, purchase, profit, margin: percent(profit, selling) };
}

export function invoiceStatus(total: number, paid: number): "UNPAID" | "PARTIAL" | "PAID" {
  if (paid <= 0) return "UNPAID";
  if (paid >= total) return "PAID";
  return "PARTIAL";
}

/** Habit completion % for a set of days: ticks / (habits × days). */
export function habitPercent(ticks: number, habitCount: number, dayCount: number): number {
  return Math.round(percent(ticks, habitCount * dayCount, 0));
}

export type Tone = "income" | "warn" | "expense";
/** Red < 50%, amber 50–99%, green 100%. */
export function habitTone(pct: number): Tone {
  if (pct >= 100) return "income";
  if (pct >= 50) return "warn";
  return "expense";
}

/** Next document number: prefix with {YYYY} replaced, 4-digit running counter per prefix. */
export function nextDocNumber(prefixTemplate: string, existing: string[], year: number): string {
  const prefix = prefixTemplate.replaceAll("{YYYY}", String(year));
  let max = 0;
  for (const n of existing) {
    if (!n.startsWith(prefix)) continue;
    const m = n.slice(prefix.length).match(/^(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return prefix + String(max + 1).padStart(4, "0");
}

/** Guess a category from earlier entries with the same/similar description. */
export function suggestCategory(
  description: string,
  history: { description: string; category: string }[],
): string | undefined {
  const q = description.trim().toLowerCase();
  if (!q) return undefined;
  const exact = history.find((h) => h.description.toLowerCase() === q);
  if (exact) return exact.category;
  const prefix = history.find((h) => h.description.toLowerCase().startsWith(q));
  return prefix?.category;
}
