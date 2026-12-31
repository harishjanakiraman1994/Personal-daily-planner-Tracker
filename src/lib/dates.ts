/** Dates are 'YYYY-MM-DD' strings in local (IST on the server via TZ) time. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n: number) => String(n).padStart(2, "0");

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): string {
  return toISODate(new Date());
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** '2026-12-31' → '31-Dec-2026' */
export function fmtDate(s: string): string {
  if (!s) return "";
  const [y, m, d] = s.split("-").map(Number);
  return `${pad(d)}-${MONTHS[m - 1]}-${y}`;
}

/** '2026-01-02' → 'Jan/02/Fri' (habit grid label) */
export function habitLabel(s: string): string {
  const d = parseISO(s);
  return `${MONTHS[d.getMonth()]}/${pad(d.getDate())}/${DAYS[d.getDay()]}`;
}

export function monthShort(m: number): string {
  return MONTHS[m - 1];
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Inclusive date range helpers. */
export type Range = { from: string; to: string };

export function monthRange(year: number, month: number): Range {
  return {
    from: `${year}-${pad(month)}-01`,
    to: `${year}-${pad(month)}-${pad(daysInMonth(year, month))}`,
  };
}

/** Indian financial year: 1 Apr – 31 Mar. */
export function fyRange(ref: string = today()): Range {
  const d = parseISO(ref);
  const startYear = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return { from: `${startYear}-04-01`, to: `${startYear + 1}-03-31` };
}

export function fyLabel(ref: string = today()): string {
  const { from } = fyRange(ref);
  const y = Number(from.slice(0, 4));
  return `FY ${y}-${String(y + 1).slice(2)}`;
}

export function yearRange(year: number): Range {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export type Period = "today" | "month" | "fy";

export function periodRange(p: Period, ref: string = today()): Range {
  if (p === "today") return { from: ref, to: ref };
  if (p === "month") {
    const d = parseISO(ref);
    return monthRange(d.getFullYear(), d.getMonth() + 1);
  }
  return fyRange(ref);
}

/** Every date in [from, to]. */
export function eachDay(r: Range): string[] {
  const out: string[] = [];
  const d = parseISO(r.from);
  const end = parseISO(r.to);
  while (d <= end) {
    out.push(toISODate(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/** Last n months as 'YYYY-MM', oldest first. */
export function lastMonths(n: number, ref: string = today()): string[] {
  const d = parseISO(ref);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${x.getFullYear()}-${pad(x.getMonth() + 1)}`);
  }
  return out;
}

export function isISODate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseISO(s).getTime());
}
