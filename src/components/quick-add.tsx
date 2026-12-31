"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OPEN_QUICK_ADD, type QuickAddDetail, type QuickAddWindow } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input, MoneyInput } from "@/components/ui/field";
import { ChipPicker, Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { saveTransaction } from "@/app/(app)/transactions/actions";
import { suggestCategory } from "@/lib/calc";
import { today } from "@/lib/dates";
import { paiseToInput, toPaise } from "@/lib/money";
import { setLocal } from "@/lib/use-local-storage";

type Opt = { name: string; tone: string };
type History = { description: string; category: string; type: "INCOME" | "EXPENSE"; bankMode: string }[];
type Last = { category?: string; bank?: string; incomeCategory?: string };

const LAST_KEY = "bizos:last";
const INCOME_LIKE = /income|sales|salary/i;
export const defaultExpenseCategory = (cats: Opt[]) =>
  cats.find((c) => !INCOME_LIKE.test(c.name))?.name ?? cats[0]?.name ?? "";
const readLast = (): Last => {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}");
  } catch {
    return {};
  }
};

/** Global add/edit sheet for ledger entries: FAB → amount → Save. */
export function QuickAdd({ categories, banks, history }: { categories: Opt[]; banks: Opt[]; history: History }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    id: undefined as string | undefined,
    type: "EXPENSE" as "INCOME" | "EXPENSE",
    amount: "",
    description: "",
    category: "",
    bankMode: "",
    txDate: today(),
  });
  const categoryTouched = useRef(false);
  const amountRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    const w = window as QuickAddWindow;
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<QuickAddDetail | undefined>).detail;
      w.__bizosQuickAdd = undefined;
      const last = readLast();
      categoryTouched.current = Boolean(d?.id);
      setErrors({});
      setForm({
        id: d?.id,
        type: d?.type ?? "EXPENSE",
        amount: d?.amount ? paiseToInput(d.amount) : "",
        description: d?.description ?? "",
        category: d?.category ?? last.category ?? defaultExpenseCategory(categories),
        bankMode: d?.bankMode ?? last.bank ?? banks[0]?.name ?? "",
        txDate: d?.txDate ?? today(),
      });
      setOpen(true);
    };
    window.addEventListener(OPEN_QUICK_ADD, onOpen);
    // Home-screen shortcut "Add expense" lands on ?add=1
    const url = new URL(window.location.href);
    if (url.searchParams.get("add") === "1") {
      url.searchParams.delete("add");
      window.history.replaceState(null, "", url.pathname + url.search);
      onOpen(new CustomEvent(OPEN_QUICK_ADD));
    } else if (w.__bizosQuickAdd) {
      // FAB was tapped before this component mounted.
      onOpen(new CustomEvent(OPEN_QUICK_ADD, { detail: w.__bizosQuickAdd }));
    }
    return () => window.removeEventListener(OPEN_QUICK_ADD, onOpen);
  }, [categories, banks]);

  const onType = (type: "INCOME" | "EXPENSE") => {
    setForm((f) => {
      if (categoryTouched.current) return { ...f, type };
      const last = readLast();
      const cat =
        type === "INCOME"
          ? (last.incomeCategory ?? categories.find((c) => INCOME_LIKE.test(c.name))?.name ?? f.category)
          : (last.category ?? f.category);
      return { ...f, type, category: cat };
    });
  };

  const onDescription = (description: string) => {
    setForm((f) => {
      const next = { ...f, description };
      if (!categoryTouched.current) {
        const match = history.find((h) => h.description.toLowerCase() === description.trim().toLowerCase());
        const cat = suggestCategory(description, history);
        if (cat) next.category = cat;
        if (match) {
          next.type = match.type;
          next.bankMode = match.bankMode;
        }
      }
      return next;
    });
  };

  const submit = (again: boolean) => {
    const amount = toPaise(form.amount);
    const description = form.description.trim() || form.category; // description optional in practice
    start(async () => {
      const res = await saveTransaction({ ...form, amount: Number.isNaN(amount) ? 0 : amount, description });
      if (!res.ok) {
        setErrors(res.fields ?? {});
        toast({ message: res.error, tone: "error" });
        return;
      }
      const last = readLast();
      setLocal(
        LAST_KEY,
        JSON.stringify({
          ...last,
          bank: form.bankMode,
          ...(form.type === "EXPENSE" ? { category: form.category } : { incomeCategory: form.category }),
        }),
      );
      toast({ message: res.message ?? "Saved" });
      router.refresh();
      if (again) {
        categoryTouched.current = false;
        setForm((f) => ({ ...f, id: undefined, amount: "", description: "" }));
        amountRef.current?.focus();
      } else {
        setOpen(false);
      }
    });
  };

  return (
    <Sheet open={open} onClose={() => setOpen(false)} title={form.id ? "Edit entry" : "Add entry"}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            submit(false);
          }
        }}
      >
        <Segmented
          label="Entry type"
          className="w-full"
          value={form.type}
          onChange={onType}
          options={[
            { value: "EXPENSE", label: "− Expense", tone: "expense" },
            { value: "INCOME", label: "+ Income", tone: "income" },
          ]}
        />
        <MoneyInput
          ref={amountRef}
          big
          label="Amount"
          data-autofocus
          placeholder="0"
          value={form.amount}
          error={errors.amount}
          onChange={(e) => set("amount", e.target.value.replace(/[^\d.,]/g, ""))}
          enterKeyHint="done"
        />
        <Input
          label="Description"
          placeholder="e.g. Lunch with client"
          list="tx-descriptions"
          value={form.description}
          error={errors.description}
          onChange={(e) => onDescription(e.target.value)}
          autoComplete="off"
        />
        <datalist id="tx-descriptions">
          {history.slice(0, 100).map((h) => (
            <option key={h.description} value={h.description} />
          ))}
        </datalist>
        <ChipPicker
          label="Category"
          value={form.category}
          onChange={(v) => {
            categoryTouched.current = true;
            set("category", v);
          }}
          options={categories}
        />
        <ChipPicker label="Paid via" value={form.bankMode} onChange={(v) => set("bankMode", v)} options={banks} />
        <Input
          label="Date"
          type="date"
          value={form.txDate}
          error={errors.txDate}
          onChange={(e) => set("txDate", e.target.value)}
        />
        <div className="flex gap-2 pt-1">
          {!form.id && (
            <Button variant="secondary" className="flex-1" disabled={pending} onClick={() => submit(true)}>
              Save & add another
            </Button>
          )}
          <Button type="submit" className="flex-1" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
