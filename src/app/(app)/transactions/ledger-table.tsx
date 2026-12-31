"use client";
import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Link2, Trash2 } from "lucide-react";
import { openQuickAdd } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/display";
import { Pill } from "@/components/ui/pill";
import { useToast } from "@/components/ui/toast";
import type { Transaction } from "@/db/schema";
import { fmtDate } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { deleteTransaction, restoreTransaction } from "./actions";

export function LedgerTable({
  rows,
  tones,
  filtered,
}: {
  rows: Transaction[];
  tones: Record<string, string>;
  filtered: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [, start] = useTransition();
  const [visible, removeOptimistic] = useOptimistic(rows, (state, id: string) => state.filter((r) => r.id !== id));

  const edit = (r: Transaction) =>
    openQuickAdd({
      id: r.id,
      txDate: r.txDate,
      description: r.description,
      category: r.category,
      type: r.type,
      amount: r.amount,
      bankMode: r.bankMode,
    });

  const remove = (r: Transaction) =>
    start(async () => {
      removeOptimistic(r.id);
      const res = await deleteTransaction(r.id);
      if (!res.ok) {
        toast({ message: res.error, tone: "error" });
        return;
      }
      router.refresh();
      toast({
        message: `Deleted ${r.description}`,
        action: {
          label: "Undo",
          onClick: async () => {
            await restoreTransaction(r.id);
            router.refresh();
          },
        },
      });
    });

  if (!visible.length) {
    return (
      <Card>
        <EmptyState
          icon={<BookOpen className="size-10" />}
          title={filtered ? "No entries match these filters." : "No entries yet. Your first one takes 3 taps."}
          action={!filtered && <Button onClick={() => openQuickAdd()}>Add your first entry</Button>}
        />
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      {/* Desktop table */}
      <table className="hidden w-full text-sm md:table">
        <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Date</th>
            <th scope="col" className="px-4 py-2 font-medium">Description</th>
            <th scope="col" className="px-4 py-2 font-medium">Category</th>
            <th scope="col" className="px-4 py-2 font-medium">Bank</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Amount</th>
            <th scope="col" className="w-12 px-2 py-2"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => (
            <tr key={r.id} className="group border-t border-border hover:bg-muted/40">
              <td className="num px-4 py-2 whitespace-nowrap text-muted-foreground">{fmtDate(r.txDate)}</td>
              <td className="px-4 py-2">
                <button
                  type="button"
                  onClick={() => edit(r)}
                  className="min-h-9 text-left hover:underline"
                  aria-label={`Edit ${r.description}`}
                >
                  {r.description}
                </button>
                {r.linkedPaymentId && <Link2 className="ml-1 inline size-3.5 text-muted-foreground" aria-label="From invoice payment" />}
              </td>
              <td className="px-4 py-2"><Pill tone={tones[`CATEGORY:${r.category}`]}>{r.category}</Pill></td>
              <td className="px-4 py-2"><Pill tone={tones[`BANK:${r.bankMode}`]}>{r.bankMode}</Pill></td>
              <td className={cn("num px-4 py-2 text-right font-medium whitespace-nowrap", r.type === "INCOME" ? "text-income" : "text-expense")}>
                {r.type === "INCOME" ? "+" : "−"} {formatINR(r.amount)}
              </td>
              <td className="px-2 py-1">
                <button
                  type="button"
                  onClick={() => remove(r)}
                  aria-label={`Delete ${r.description}`}
                  className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground opacity-60 hover:bg-expense/10 hover:text-expense group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile list: tap to edit */}
      <ul className="divide-y divide-border md:hidden">
        {visible.map((r) => (
          <li key={r.id} className="flex items-center gap-2 pr-1">
            <button
              type="button"
              onClick={() => edit(r)}
              className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left"
            >
              <span className="sr-only">Edit </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.description}</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="num text-xs text-muted-foreground">{fmtDate(r.txDate)}</span>
                  <Pill tone={tones[`CATEGORY:${r.category}`]}>{r.category}</Pill>
                  <Pill tone={tones[`BANK:${r.bankMode}`]}>{r.bankMode}</Pill>
                </div>
              </div>
              <span className={cn("num shrink-0 font-semibold", r.type === "INCOME" ? "text-income" : "text-expense")}>
                {r.type === "INCOME" ? "+" : "−"}{formatINR(r.amount)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => remove(r)}
              aria-label={`Delete ${r.description}`}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-expense"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
