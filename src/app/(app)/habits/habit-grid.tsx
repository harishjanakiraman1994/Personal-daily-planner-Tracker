"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ListChecks } from "lucide-react";
import { Card, EmptyState, ProgressBar } from "@/components/ui/display";
import { useToast } from "@/components/ui/toast";
import { habitPercent } from "@/lib/calc";
import { habitLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { toggleHabit } from "./actions";

type H = { id: string; icon: string; label: string };

export function HabitGrid({
  year,
  monthName,
  habits,
  days,
  ticks: initialTicks,
  monthCounts: initialMonth,
  yearCounts: initialYear,
  monthDays,
  yearDays,
  today,
}: {
  year: number;
  monthName: string;
  habits: H[];
  days: string[];
  ticks: string[];
  monthCounts: Record<string, number>;
  yearCounts: Record<string, number>;
  monthDays: number;
  yearDays: number;
  today: string;
}) {
  const toast = useToast();
  const [, start] = useTransition();
  const [ticks, setTicks] = useState(() => new Set(initialTicks));
  const [monthCounts, setMonthCounts] = useState(initialMonth);
  const [yearCounts, setYearCounts] = useState(initialYear);
  const todayRef = useRef<HTMLTableRowElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Centre today inside the grid only; scrollIntoView would also scroll the page and hide the summary rows.
  useEffect(() => {
    const box = scrollRef.current;
    const row = todayRef.current;
    if (box && row) box.scrollTop = row.offsetTop - box.clientHeight / 2;
  }, []);

  // Optimistic: flip locally first, roll back if the server says no.
  const toggle = (habitId: string, date: string) => {
    const key = `${habitId}|${date}`;
    const done = !ticks.has(key);
    const apply = (on: boolean) => {
      setTicks((s) => {
        const n = new Set(s);
        if (on) n.add(key);
        else n.delete(key);
        return n;
      });
      const d = on ? 1 : -1;
      setMonthCounts((c) => ({ ...c, [habitId]: (c[habitId] ?? 0) + d }));
      setYearCounts((c) => ({ ...c, [habitId]: (c[habitId] ?? 0) + d }));
    };
    apply(done);
    start(async () => {
      const res = await toggleHabit(habitId, date, done);
      if (!res.ok) {
        apply(!done);
        toast({ message: res.error, tone: "error" });
      }
    });
  };

  if (!habits.length) {
    return (
      <Card>
        <EmptyState icon={<ListChecks className="size-10" />} title="No habits yet. Add up to 5 daily habits with Edit habits." />
      </Card>
    );
  }

  const sum = (c: Record<string, number>) => habits.reduce((a, h) => a + (c[h.id] ?? 0), 0);
  const yearPct = habitPercent(sum(yearCounts), habits.length, yearDays);
  const monthPct = habitPercent(sum(monthCounts), habits.length, monthDays);

  return (
    <Card className="overflow-hidden">
      <div ref={scrollRef} className="max-h-[calc(100dvh-220px)] overflow-auto" tabIndex={0} role="region" aria-label={`Habit tracker, ${monthName} ${year}`}>
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10 bg-card">
            <tr>
              <th scope="col" className="w-24 border-b border-border px-2 py-2 text-left text-xs font-medium text-muted-foreground">
                Day
              </th>
              {habits.map((h) => (
                <th key={h.id} scope="col" className="border-b border-border px-1 py-2 text-center" title={h.label}>
                  <span className="text-xl" aria-hidden>
                    {h.icon}
                  </span>
                  <span className="block truncate text-[10px] font-medium text-muted-foreground">{h.label}</span>
                </th>
              ))}
              <th scope="col" className="w-14 border-b border-border px-1 py-2 text-center text-xs font-medium text-muted-foreground">
                %
              </th>
              <th scope="col" className="hidden min-w-24 border-b border-border px-2 py-2 text-left text-xs font-medium text-muted-foreground sm:table-cell">
                Progress
              </th>
            </tr>
            <SummaryRow label={String(year)} habits={habits} counts={yearCounts} pct={yearPct} strong />
            <SummaryRow label={monthName.toUpperCase()} habits={habits} counts={monthCounts} pct={monthPct} />
          </thead>
          <tbody>
            {days.map((d) => {
              const done = habits.filter((h) => ticks.has(`${h.id}|${d}`)).length;
              const pct = habitPercent(done, habits.length, 1);
              const isToday = d === today;
              const future = d > today;
              return (
                <tr key={d} ref={isToday ? todayRef : undefined} className={cn(isToday && "bg-primary/5")}>
                  <th
                    scope="row"
                    className={cn(
                      "num border-b border-border px-2 py-1 text-left text-xs font-medium whitespace-nowrap",
                      isToday ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {habitLabel(d)}
                  </th>
                  {habits.map((h) => {
                    const on = ticks.has(`${h.id}|${d}`);
                    return (
                      <td key={h.id} className="border-b border-border p-0.5 text-center">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          aria-label={`${h.label}, ${habitLabel(d)}`}
                          disabled={future}
                          onClick={() => toggle(h.id, d)}
                          className={cn(
                            "mx-auto grid size-11 place-items-center rounded-lg border-2 transition-colors disabled:opacity-30",
                            on ? "border-income-fill bg-income-fill text-on-fill" : "border-input hover:border-income-fill",
                          )}
                        >
                          {on && <Check className="size-5" strokeWidth={3} aria-hidden />}
                        </button>
                      </td>
                    );
                  })}
                  <td className="num border-b border-border px-1 text-center text-xs font-medium">{future ? "" : `${pct}%`}</td>
                  <td className="hidden border-b border-border px-2 sm:table-cell">
                    {!future && <ProgressBar pct={pct} label={`${habitLabel(d)} completion`} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function SummaryRow({
  label,
  habits,
  counts,
  pct,
  strong,
}: {
  label: string;
  habits: H[];
  counts: Record<string, number>;
  pct: number;
  strong?: boolean;
}) {
  return (
    <tr className={cn(strong ? "bg-primary/10" : "bg-muted")}>
      <th scope="row" className="border-b border-border px-2 py-1.5 text-left text-xs font-bold">
        {label}
      </th>
      {habits.map((h) => (
        <td key={h.id} className="num border-b border-border px-1 py-1.5 text-center text-xs font-semibold">
          {counts[h.id] ?? 0}
        </td>
      ))}
      <td className="num border-b border-border px-1 py-1.5 text-center text-xs font-bold">{pct}%</td>
      <td className="hidden border-b border-border px-2 py-1.5 sm:table-cell">
        <ProgressBar pct={pct} label={`${label} completion`} thin />
      </td>
    </tr>
  );
}
