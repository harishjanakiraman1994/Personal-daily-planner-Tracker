/** All money is stored and passed around as integer paise. */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const inrShort = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** 125000_00 → "₹1,25,000.00" */
export function formatINR(paise: number, opts: { short?: boolean } = {}): string {
  const rupees = (paise ?? 0) / 100;
  return (opts.short ? inrShort : inr).format(rupees);
}

/** Plain number for inputs: 125050 → "1250.5" */
export function paiseToInput(paise: number): string {
  if (!paise) return "";
  return String(paise / 100);
}

/** "1,250.50" | "1250.5" | 1250.5 → 125050. Invalid → NaN. */
export function toPaise(value: string | number): number {
  if (typeof value === "number") return Math.round(value * 100);
  const cleaned = value.replace(/[₹,\s]/g, "");
  const m = cleaned.match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (!m || (m[2] === "" && !m[3])) return NaN;
  // Parse digits directly: float maths turns "1.005" into 100.4999… paise.
  const [, sign, int, frac = ""] = m;
  const f = (frac + "000").slice(0, 3);
  let paise = Number(int || "0") * 100 + Number(f.slice(0, 2));
  if (Number(f[2]) >= 5) paise += 1;
  return sign ? -paise : paise;
}

/** Line total in paise for a qty that may be fractional. */
export function lineTotal(qty: number, ratePaise: number): number {
  return Math.round(qty * ratePaise);
}

export function percent(part: number, whole: number, digits = 1): number {
  if (!whole) return 0;
  const f = 10 ** digits;
  return Math.round((part / whole) * 100 * f) / f;
}
