"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function CashflowChart({ data }: { data: { label: string; income: number; expense: number }[] }) {
  const empty = data.every((d) => !d.income && !d.expense);
  if (empty) {
    return <p className="grid h-56 place-items-center text-sm text-muted-foreground">Your monthly income and expense bars will appear here.</p>;
  }
  return (
    <div className="h-56" role="img" aria-label="Bar chart of monthly income and expense for the last 12 months">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={2} margin={{ left: -12, right: 4, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            tickFormatter={(v) => compact.format(v)}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--foreground)",
              fontVariantNumeric: "tabular-nums",
            }}
            formatter={(v, name) => [full.format(Number(v)), name === "income" ? "Income" : "Expense"]}
          />
          <Bar dataKey="income" fill="var(--income-fill)" radius={[3, 3, 0, 0]} maxBarSize={18} />
          <Bar dataKey="expense" fill="var(--expense-fill)" radius={[3, 3, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
