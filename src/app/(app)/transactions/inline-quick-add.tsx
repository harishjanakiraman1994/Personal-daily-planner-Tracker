"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { today } from "@/lib/dates";
import { toPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import { readJSON, setLocal, useLocalStorage } from "@/lib/use-local-storage";
import { saveTransaction } from "./actions";
import { defaultExpenseCategory } from "@/components/quick-add";

type Opt = { name: string; tone: string };
const cls = "min-h-9 rounded-md border border-input bg-card px-2 text-sm";

/** Desktop-only one-line entry row: type amount, Tab, description, Enter. */
export function InlineQuickAdd({ categories, banks }: { categories: Opt[]; banks: Opt[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const amountRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({
    type: "EXPENSE" as "INCOME" | "EXPENSE",
    amount: "",
    description: "",
    category: null as string | null, // null = use remembered default
    bankMode: null as string | null,
    txDate: today(),
  });

  const last = readJSON<{ category?: string; bank?: string; incomeCategory?: string }>(useLocalStorage("bizos:last"), {});
  const cat = f.category ?? last.category ?? defaultExpenseCategory(categories);
  const bank = f.bankMode ?? last.bank ?? banks[0]?.name ?? "";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const amount = toPaise(f.amount);
      const res = await saveTransaction({
        ...f,
        category: cat,
        bankMode: bank,
        amount: Number.isNaN(amount) ? 0 : amount,
        description: f.description.trim() || cat,
      });
      if (!res.ok) {
        toast({ message: Object.values(res.fields ?? {})[0] ?? res.error, tone: "error" });
        return;
      }
      toast({ message: res.message ?? "Saved" });
      setLocal(
        "bizos:last",
        JSON.stringify({ ...last, bank, ...(f.type === "EXPENSE" ? { category: cat } : { incomeCategory: cat }) }),
      );
      setF((x) => ({ ...x, amount: "", description: "" }));
      amountRef.current?.focus();
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={submit}
      aria-label="Quick add entry"
      className="mb-3 hidden items-center gap-2 rounded-xl border border-border bg-card p-2 shadow-sm md:flex"
    >
      <button
        type="button"
        onClick={() => setF((x) => ({ ...x, type: x.type === "EXPENSE" ? "INCOME" : "EXPENSE" }))}
        aria-label={`Type: ${f.type === "EXPENSE" ? "Expense" : "Income"}. Click to switch.`}
        data-tone={f.type === "EXPENSE" ? "expense" : "income"}
        className={cn("min-h-9 w-24 shrink-0 rounded-md text-sm font-medium")}
      >
        {f.type === "EXPENSE" ? "− Expense" : "+ Income"}
      </button>
      <input
        ref={amountRef}
        aria-label="Amount"
        inputMode="decimal"
        placeholder="₹ Amount"
        className={cn(cls, "num w-32 text-right")}
        value={f.amount}
        onChange={(e) => setF((x) => ({ ...x, amount: e.target.value.replace(/[^\d.,]/g, "") }))}
      />
      <input
        aria-label="Description"
        placeholder="Description"
        list="tx-descriptions"
        className={cn(cls, "min-w-0 flex-1")}
        value={f.description}
        onChange={(e) => setF((x) => ({ ...x, description: e.target.value }))}
      />
      <select aria-label="Category" className={cls} value={cat} onChange={(e) => setF((x) => ({ ...x, category: e.target.value }))}>
        {categories.map((c) => (
          <option key={c.name}>{c.name}</option>
        ))}
      </select>
      <select aria-label="Bank" className={cls} value={bank} onChange={(e) => setF((x) => ({ ...x, bankMode: e.target.value }))}>
        {banks.map((b) => (
          <option key={b.name}>{b.name}</option>
        ))}
      </select>
      <input
        type="date"
        aria-label="Date"
        className={cls}
        value={f.txDate}
        onChange={(e) => setF((x) => ({ ...x, txDate: e.target.value }))}
      />
      <button type="submit" disabled={pending} className="min-h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
        Add
      </button>
    </form>
  );
}
