import { Suspense } from "react";
import Link from "next/link";
import { ClipboardList, FileText } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card, KpiCard, PageSkeleton } from "@/components/ui/display";
import { Pill } from "@/components/ui/pill";
import { requireSession } from "@/lib/auth";
import { invoiceTotals, pendingPayments } from "@/lib/data/documents";
import { listGoals, todayView } from "@/lib/data/habits";
import { goalProgress } from "@/lib/data/reports";
import { listTransactions, monthlyCashflow, totalsForRange } from "@/lib/data/transactions";
import { getMasters, getWorkspace, toneMap } from "@/lib/data/workspace";
import { fmtDate, fyLabel, lastMonths, monthShort, parseISO, periodRange, today, type Period } from "@/lib/dates";
import { formatINR, percent } from "@/lib/money";
import { cn } from "@/lib/utils";
import { AddEntryButton, PeriodSwitch } from "./dashboard-client";
import { CashflowChart } from "./cashflow-chart";
import { TodayHabits } from "./today-habits";
import { ProgressBar } from "@/components/ui/display";

type SP = Promise<{ p?: string }>;

async function DashboardContent({ searchParams }: { searchParams: SP }) {
  const { workspaceId } = await requireSession();
  const { p } = await searchParams;
  const period: Period = p === "today" || p === "fy" ? p : "month";
  const r = periodRange(period);
  const cash = totalsForRange(workspaceId, r);
  const inv = invoiceTotals(workspaceId, r);
  const pending = pendingPayments(workspaceId);
  const recent = listTransactions(workspaceId, {}, 5);
  const tones = toneMap(getMasters(workspaceId));
  const chart = monthlyCashflow(workspaceId, lastMonths(12)).map((m) => ({
    label: monthShort(Number(m.month.slice(5))),
    income: m.income / 100,
    expense: m.expense / 100,
  }));
  const habits = todayView(workspaceId);
  const year = parseISO(today()).getFullYear();
  const goals = goalProgress(workspaceId, listGoals(workspaceId, year));
  const name = getWorkspace(workspaceId).settings.businessName;
  const periodLabel = period === "today" ? "Today" : period === "month" ? "This month" : fyLabel();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{fmtDate(today())}</p>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{name}</h1>
        </div>
        <PeriodSwitch value={period} />
      </div>

      {/* Quick actions */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        <AddEntryButton />
        <ButtonLink variant="secondary" href="/invoices/new">
          <FileText className="size-4" aria-hidden /> New invoice
        </ButtonLink>
        <ButtonLink variant="secondary" href="/estimates/new">
          <ClipboardList className="size-4" aria-hidden /> New estimate
        </ButtonLink>
      </div>

      <section aria-label={`Key figures, ${periodLabel}`} className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard label={`Income · ${periodLabel}`} value={formatINR(cash.income)} tone="income" />
        <KpiCard label={`Expense · ${periodLabel}`} value={formatINR(cash.expense)} tone="expense" />
        <KpiCard
          label="Net cashflow"
          value={`${cash.net < 0 ? "−" : ""}${formatINR(Math.abs(cash.net))}`}
          tone={cash.net >= 0 ? "income" : "expense"}
        />
        <KpiCard
          label="Invoice profit"
          value={formatINR(inv.profit)}
          sub={`${inv.count} invoice${inv.count === 1 ? "" : "s"} · ${percent(inv.profit, inv.selling)}% margin`}
        />
        <Link href="/invoices?status=UNPAID" className="col-span-2 rounded-xl lg:col-span-1">
          <KpiCard
            label="Pending payments"
            value={formatINR(pending.amount)}
            sub={`${pending.count} unpaid / partial`}
            tone={pending.amount > 0 ? "warn" : undefined}
          />
        </Link>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <TodayHabits date={habits.date} habits={habits.habits.map(({ id, icon, label, done }) => ({ id, icon, label, done }))} />

        <Card className="p-4 lg:col-span-2">
          <h2 className="mb-2 font-semibold">Cashflow · last 12 months</h2>
          <CashflowChart data={chart} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 className="font-semibold">Recent entries</h2>
            <Link href="/transactions" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
              View all
            </Link>
          </div>
          {!recent.length ? (
            <p className="px-4 pb-4 text-sm text-muted-foreground">No entries yet. Tap + to add your first.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.description}</p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="num text-xs text-muted-foreground">{fmtDate(t.txDate)}</span>
                      <Pill tone={tones[`CATEGORY:${t.category}`]}>{t.category}</Pill>
                    </div>
                  </div>
                  <span className={cn("num text-sm font-semibold", t.type === "INCOME" ? "text-income" : "text-expense")}>
                    {t.type === "INCOME" ? "+" : "−"}
                    {formatINR(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">{year} goals</h2>
            <Link href="/habits" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
              Edit
            </Link>
          </div>
          <ul className="space-y-3">
            {goals.map((g) => (
              <li key={g.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{g.label}</span>
                  <span className="num text-muted-foreground">{g.pct}%</span>
                </div>
                <ProgressBar pct={g.pct} label={`${g.label} progress`} />
              </li>
            ))}
            {!goals.length && <li className="text-sm text-muted-foreground">No goals yet.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DashboardContent {...props} />
    </Suspense>
  );
}
