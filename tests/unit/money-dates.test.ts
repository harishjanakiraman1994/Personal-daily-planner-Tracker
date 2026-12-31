import { describe, expect, it } from "vitest";
import { formatINR, lineTotal, paiseToInput, percent, toPaise } from "@/lib/money";
import { eachDay, fmtDate, fyLabel, fyRange, habitLabel, lastMonths, monthRange, periodRange } from "@/lib/dates";

describe("money", () => {
  it("formats in Indian grouping with ₹ and 2 decimals", () => {
    expect(formatINR(125000_00)).toBe("₹1,25,000.00");
    expect(formatINR(1_00_00_000_00)).toBe("₹1,00,00,000.00");
    expect(formatINR(0)).toBe("₹0.00");
    expect(formatINR(5)).toBe("₹0.05");
    expect(formatINR(150_000_50, { short: true })).toBe("₹1,50,001");
  });

  it("parses user input to paise without float drift", () => {
    expect(toPaise("1,250.50")).toBe(125050);
    expect(toPaise("₹ 99.99")).toBe(9999);
    expect(toPaise("0.1")).toBe(10);
    expect(toPaise("1.005")).toBe(101); // rounds to nearest paisa
    expect(toPaise(19.99)).toBe(1999);
    expect(toPaise("")).toBeNaN();
    expect(toPaise("12abc")).toBeNaN();
    expect(toPaise("1.2.3")).toBeNaN();
  });

  it("round-trips for inputs", () => {
    expect(paiseToInput(125050)).toBe("1250.5");
    expect(paiseToInput(0)).toBe("");
  });

  it("computes line totals for fractional qty", () => {
    expect(lineTotal(2.5, 1000_00)).toBe(2500_00);
    expect(lineTotal(3, 33_33)).toBe(99_99);
    expect(lineTotal(0.333, 100)).toBe(33);
  });

  it("percent handles zero", () => {
    expect(percent(5, 0)).toBe(0);
    expect(percent(5500, 15000)).toBe(36.7);
  });
});

describe("dates", () => {
  it("formats DD-MMM-YYYY", () => {
    expect(fmtDate("2026-12-31")).toBe("31-Dec-2026");
    expect(fmtDate("2026-01-05")).toBe("05-Jan-2026");
  });

  it("habit labels look like Jan/01/Thu", () => {
    expect(habitLabel("2026-01-01")).toBe("Jan/01/Thu");
    expect(habitLabel("2026-01-02")).toBe("Jan/02/Fri");
  });

  it("uses the Indian financial year (Apr–Mar)", () => {
    expect(fyRange("2026-12-31")).toEqual({ from: "2026-04-01", to: "2027-03-31" });
    expect(fyRange("2027-03-31")).toEqual({ from: "2026-04-01", to: "2027-03-31" });
    expect(fyRange("2026-04-01")).toEqual({ from: "2026-04-01", to: "2027-03-31" });
    expect(fyRange("2026-03-31")).toEqual({ from: "2025-04-01", to: "2026-03-31" });
    expect(fyLabel("2026-12-31")).toBe("FY 2026-27");
  });

  it("month ranges handle leap years", () => {
    expect(monthRange(2028, 2)).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(monthRange(2026, 2).to).toBe("2026-02-28");
  });

  it("period ranges", () => {
    expect(periodRange("today", "2026-12-31")).toEqual({ from: "2026-12-31", to: "2026-12-31" });
    expect(periodRange("month", "2026-12-31")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("eachDay and lastMonths", () => {
    expect(eachDay({ from: "2026-12-30", to: "2027-01-02" })).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(lastMonths(3, "2026-01-15")).toEqual(["2025-11", "2025-12", "2026-01"]);
  });
});
