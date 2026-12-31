"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import type { TxFilters } from "@/lib/data/transactions";
import { monthRange, parseISO, today } from "@/lib/dates";
import { cn } from "@/lib/utils";

const selectCls = "min-h-11 rounded-md border border-input bg-card px-2 text-sm sm:min-h-9";

export function LedgerFilters({
  filters,
  categories,
  banks,
}: {
  filters: TxFilters;
  categories: string[];
  banks: string[];
}) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(filters.q ?? "");

  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  // Debounced search
  useEffect(() => {
    if ((filters.q ?? "") === q) return;
    const id = setTimeout(() => update({ q: q || undefined }), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const d = parseISO(today());
  const thisMonth = monthRange(d.getFullYear(), d.getMonth() + 1);
  const lastMonth = monthRange(
    d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(),
    d.getMonth() === 0 ? 12 : d.getMonth(),
  );
  const presets = [
    { label: "Today", from: today(), to: today() },
    { label: "This month", ...thisMonth },
    { label: "Last month", ...lastMonth },
  ];
  const active = Object.values(filters).some(Boolean);

  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            data-search
            type="search"
            aria-label="Search descriptions (/)"
            placeholder="Search…  ( / )"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-h-11 w-full rounded-md border border-input bg-card pl-9 pr-3 text-base sm:min-h-9 sm:text-sm"
          />
        </div>
        <select
          aria-label="Type"
          className={selectCls}
          value={filters.type ?? ""}
          onChange={(e) => update({ type: e.target.value || undefined })}
        >
          <option value="">All types</option>
          <option value="INCOME">Income</option>
          <option value="EXPENSE">Expense</option>
        </select>
        <select
          aria-label="Category"
          className={selectCls}
          value={filters.category ?? ""}
          onChange={(e) => update({ category: e.target.value || undefined })}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Bank"
          className={selectCls}
          value={filters.bank ?? ""}
          onChange={(e) => update({ bank: e.target.value || undefined })}
        >
          <option value="">All banks</option>
          {banks.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </div>
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
        {presets.map((p) => {
          const on = filters.from === p.from && filters.to === p.to;
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={on}
              onClick={() => update(on ? { from: undefined, to: undefined } : { from: p.from, to: p.to })}
              className={cn(
                "min-h-11 shrink-0 rounded-full border px-3 text-sm sm:min-h-8",
                on ? "border-primary bg-primary/10 text-primary" : "border-input text-muted-foreground hover:bg-muted",
              )}
            >
              {p.label}
            </button>
          );
        })}
        <label className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          From
          <input
            type="date"
            className={selectCls}
            value={filters.from ?? ""}
            onChange={(e) => update({ from: e.target.value || undefined })}
          />
        </label>
        <label className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          To
          <input
            type="date"
            className={selectCls}
            value={filters.to ?? ""}
            onChange={(e) => update({ to: e.target.value || undefined })}
          />
        </label>
        {active && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              router.replace(path, { scroll: false });
            }}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm text-muted-foreground hover:bg-muted sm:min-h-8"
          >
            <X className="size-4" aria-hidden /> Clear
          </button>
        )}
      </div>
    </div>
  );
}
