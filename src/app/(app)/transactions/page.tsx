import { Suspense } from "react";
import type { Metadata } from "next";
import { Download } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader, PageSkeleton } from "@/components/ui/display";
import { requireSession } from "@/lib/auth";
import { listTransactions, parseTxFilters, totals } from "@/lib/data/transactions";
import { getMasters, toneMap } from "@/lib/data/workspace";
import { formatINR } from "@/lib/money";
import { LedgerFilters } from "./ledger-filters";
import { LedgerTable } from "./ledger-table";
import { InlineQuickAdd } from "./inline-quick-add";

export const metadata: Metadata = { title: "Ledger" };

type SP = Promise<Record<string, string | string[] | undefined>>;

async function LedgerContent({ searchParams }: { searchParams: SP }) {
  const { workspaceId } = await requireSession();
  const sp = await searchParams;
  const f = parseTxFilters(sp);
  const rows = listTransactions(workspaceId, f);
  const sum = totals(workspaceId, f);
  const masters = getMasters(workspaceId);
  const tones = toneMap(masters);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
  const opts = (k: "categories" | "banks") => masters[k].map(({ name, tone }) => ({ name, tone }));

  return (
    <>
      <PageHeader
        title="Ledger"
        actions={
          <ButtonLink variant="secondary" size="sm" href={`/api/transactions/csv${qs ? `?${qs}` : ""}`} prefetch={false}>
            <Download className="size-4" aria-hidden /> CSV
          </ButtonLink>
        }
      />
      <InlineQuickAdd categories={opts("categories")} banks={opts("banks")} />
      <LedgerFilters
        filters={f}
        categories={masters.categories.map((c) => c.name)}
        banks={masters.banks.map((b) => b.name)}
      />
      <LedgerTable rows={rows} tones={tones} filtered={Object.values(f).some(Boolean)} />
      <div
        className="sticky bottom-20 z-10 mt-3 grid grid-cols-3 gap-2 rounded-xl border border-border bg-card/95 p-3 text-center shadow-sm backdrop-blur md:bottom-4"
        aria-label="Totals for the entries shown"
      >
        <div>
          <p className="text-xs text-muted-foreground">Income</p>
          <p className="num text-sm font-semibold text-income sm:text-base">{formatINR(sum.income)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Expense</p>
          <p className="num text-sm font-semibold text-expense sm:text-base">{formatINR(sum.expense)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Net</p>
          <p className={`num text-sm font-semibold sm:text-base ${sum.net >= 0 ? "text-income" : "text-expense"}`}>
            {sum.net < 0 ? "−" : ""}
            {formatINR(Math.abs(sum.net))}
          </p>
        </div>
      </div>
    </>
  );
}

export default function TransactionsPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LedgerContent searchParams={searchParams} />
    </Suspense>
  );
}
