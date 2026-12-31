import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, KpiCard, PageHeader, PageSkeleton } from "@/components/ui/display";
import { Pill } from "@/components/ui/pill";
import { requireSession } from "@/lib/auth";
import { clientProfit, itemProfit, monthlyPL } from "@/lib/data/reports";
import { fmtDate, fyLabel, fyRange, isISODate, monthRange, monthShort, parseISO, today, type Range } from "@/lib/dates";
import { formatINR, percent } from "@/lib/money";
import { cn } from "@/lib/utils";
import { BarChart3 } from "lucide-react";

export const metadata: Metadata = { title: "Reports" };

type SP = Promise<{ from?: string; to?: string }>;

function presets() {
  const t = today();
  const d = parseISO(t);
  const fy = fyRange(t);
  const lastFyRef = `${Number(fy.from.slice(0, 4)) - 1}-06-01`;
  return [
    { label: fyLabel(t), ...fy },
    { label: fyLabel(lastFyRef), ...fyRange(lastFyRef) },
    { label: "This month", ...monthRange(d.getFullYear(), d.getMonth() + 1) },
  ];
}

const money = (v: number, signed = false) => (
  <span className={cn("num", v === 0 ? "text-muted-foreground" : signed && (v > 0 ? "text-income" : "text-expense"))}>
    {signed && v < 0 ? "−" : ""}
    {formatINR(Math.abs(v))}
  </span>
);

const th = "px-3 py-2 font-medium";
const td = "px-3 py-2";

async function ReportsContent({ searchParams }: { searchParams: SP }) {
  const { workspaceId } = await requireSession();
  const sp = await searchParams;
  const ps = presets();
  const r: Range = isISODate(sp.from) && isISODate(sp.to) && sp.from <= sp.to ? { from: sp.from, to: sp.to } : ps[0];
  const pl = monthlyPL(workspaceId, r);
  const items = itemProfit(workspaceId, r);
  const clients = clientProfit(workspaceId, r);
  const t = pl.reduce(
    (a, m) => ({ income: a.income + m.income, expense: a.expense + m.expense, sales: a.sales + m.sales, profit: a.profit + m.profit }),
    { income: 0, expense: 0, sales: 0, profit: 0 },
  );

  return (
    <>
      <PageHeader title="Reports" />
      <form className="mb-4 flex flex-wrap items-end gap-2" action="/reports">
        {ps.map((p) => {
          const on = p.from === r.from && p.to === r.to;
          return (
            <Link
              key={p.label}
              href={`/reports?from=${p.from}&to=${p.to}`}
              aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border px-3 text-sm sm:min-h-9",
                on ? "border-primary bg-primary/10 text-primary" : "border-input text-muted-foreground hover:bg-muted",
              )}
            >
              {p.label}
            </Link>
          );
        })}
        <label className="flex flex-col text-xs text-muted-foreground">
          From
          <input type="date" name="from" defaultValue={r.from} className="min-h-11 rounded-md border border-input bg-card px-2 text-sm sm:min-h-9" />
        </label>
        <label className="flex flex-col text-xs text-muted-foreground">
          To
          <input type="date" name="to" defaultValue={r.to} className="min-h-11 rounded-md border border-input bg-card px-2 text-sm sm:min-h-9" />
        </label>
        <button type="submit" className="min-h-11 rounded-md border border-input bg-card px-3 text-sm font-medium hover:bg-muted sm:min-h-9">
          Apply
        </button>
      </form>
      <p className="num mb-3 text-sm text-muted-foreground">
        {fmtDate(r.from)} to {fmtDate(r.to)}
      </p>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Cash in" value={formatINR(t.income)} tone="income" />
        <KpiCard label="Cash out" value={formatINR(t.expense)} tone="expense" />
        <KpiCard label="Invoice sales" value={formatINR(t.sales)} />
        <KpiCard label="Invoice profit" value={formatINR(t.profit)} sub={`${percent(t.profit, t.sales)}% margin`} tone="income" />
      </div>

      <section aria-labelledby="pl" className="mb-6">
        <h2 id="pl" className="mb-2 font-semibold">Monthly P&L</h2>
        <Card className="overflow-x-auto" tabIndex={0} role="region" aria-label="Monthly P&amp;L table">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className={th}>Month</th>
                <th scope="col" className={cn(th, "text-right")}>Income</th>
                <th scope="col" className={cn(th, "text-right")}>Expense</th>
                <th scope="col" className={cn(th, "text-right")}>Net cashflow</th>
                <th scope="col" className={cn(th, "text-right")}>Invoice sales</th>
                <th scope="col" className={cn(th, "text-right")}>Invoice profit</th>
              </tr>
            </thead>
            <tbody>
              {pl.map((m) => (
                <tr key={m.month} className="border-t border-border">
                  <th scope="row" className={cn(td, "text-left font-medium")}>
                    {monthShort(Number(m.month.slice(5)))} {m.month.slice(0, 4)}
                  </th>
                  <td className={cn(td, "text-right")}>{money(m.income)}</td>
                  <td className={cn(td, "text-right")}>{money(m.expense)}</td>
                  <td className={cn(td, "text-right font-medium")}>{money(m.net, true)}</td>
                  <td className={cn(td, "text-right")}>{money(m.sales)}</td>
                  <td className={cn(td, "text-right")}>{money(m.profit, true)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border font-semibold">
                <th scope="row" className={cn(td, "text-left")}>Total</th>
                <td className={cn(td, "text-right")}>{money(t.income)}</td>
                <td className={cn(td, "text-right")}>{money(t.expense)}</td>
                <td className={cn(td, "text-right")}>{money(t.income - t.expense, true)}</td>
                <td className={cn(td, "text-right")}>{money(t.sales)}</td>
                <td className={cn(td, "text-right")}>{money(t.profit, true)}</td>
              </tr>
            </tfoot>
          </table>
        </Card>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="items">
          <h2 id="items" className="mb-2 font-semibold">Item-wise profit</h2>
          <Card className="overflow-x-auto" tabIndex={0} role="region" aria-label="Item-wise profit table">
            {!items.length ? (
              <EmptyState icon={<BarChart3 className="size-8" />} title="No invoice items in this period." />
            ) : (
              <table className="w-full min-w-[420px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className={th}>Item</th>
                    <th scope="col" className={cn(th, "text-right")}>Qty</th>
                    <th scope="col" className={cn(th, "text-right")}>Sales</th>
                    <th scope="col" className={cn(th, "text-right")}>Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.description + i.itemType} className="border-t border-border">
                      <td className={td}>
                        <span className="mr-2">{i.description}</span>
                        <Pill tone={i.itemType === "PRODUCT" ? "sky" : "violet"}>{i.itemType === "PRODUCT" ? "Product" : "Service"}</Pill>
                      </td>
                      <td className={cn(td, "num text-right")}>{Math.round(i.qty * 100) / 100}</td>
                      <td className={cn(td, "text-right")}>{money(i.sales)}</td>
                      <td className={cn(td, "text-right")}>
                        {money(i.profit, true)}
                        <span className="num block text-xs text-muted-foreground">{i.margin}%</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </section>

        <section aria-labelledby="clients">
          <h2 id="clients" className="mb-2 font-semibold">Client-wise profit</h2>
          <Card className="overflow-x-auto" tabIndex={0} role="region" aria-label="Client-wise profit table">
            {!clients.length ? (
              <EmptyState icon={<BarChart3 className="size-8" />} title="No invoices in this period." />
            ) : (
              <table className="w-full min-w-[420px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className={th}>Client</th>
                    <th scope="col" className={cn(th, "text-right")}>Sales</th>
                    <th scope="col" className={cn(th, "text-right")}>Profit</th>
                    <th scope="col" className={cn(th, "text-right")}>Due</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr key={c.client} className="border-t border-border">
                      <td className={td}>
                        {c.client}
                        <span className="num block text-xs text-muted-foreground">
                          {c.invoices} invoice{c.invoices === 1 ? "" : "s"}
                        </span>
                      </td>
                      <td className={cn(td, "text-right")}>{money(c.sales)}</td>
                      <td className={cn(td, "text-right")}>
                        {money(c.profit, true)}
                        <span className="num block text-xs text-muted-foreground">{c.margin}%</span>
                      </td>
                      <td className={cn(td, "text-right")}>{c.due > 0 ? <span className="num text-warn">{formatINR(c.due)}</span> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </section>
      </div>
    </>
  );
}

export default function ReportsPage(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReportsContent {...props} />
    </Suspense>
  );
}
