"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Card, ProgressBar } from "@/components/ui/display";
import { useToast } from "@/components/ui/toast";
import { habitPercent } from "@/lib/calc";
import { cn } from "@/lib/utils";
import { toggleHabit } from "./habits/actions";

type H = { id: string; icon: string; label: string; done: boolean };

/** Dashboard card: tick today's habits in 1 tap each. */
export function TodayHabits({ date, habits: initial }: { date: string; habits: H[] }) {
  const toast = useToast();
  const [, start] = useTransition();
  const [habits, setHabits] = useState(initial);
  const done = habits.filter((h) => h.done).length;
  const pct = habitPercent(done, habits.length, 1);

  const toggle = (id: string) => {
    const h = habits.find((x) => x.id === id)!;
    const next = !h.done;
    setHabits((hs) => hs.map((x) => (x.id === id ? { ...x, done: next } : x)));
    start(async () => {
      const res = await toggleHabit(id, date, next);
      if (!res.ok) {
        setHabits((hs) => hs.map((x) => (x.id === id ? { ...x, done: !next } : x)));
        toast({ message: res.error, tone: "error" });
      }
    });
  };

  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">Today&apos;s habits</h2>
        <Link href="/habits" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
          Tracker
        </Link>
      </div>
      <p className="num mb-1 text-2xl font-semibold">{pct}%</p>
      <ProgressBar pct={pct} label="Today's habit score" />
      <div className="mt-4 grid grid-cols-5 gap-2">
        {habits.map((h) => (
          <button
            key={h.id}
            type="button"
            role="checkbox"
            aria-checked={h.done}
            aria-label={h.label}
            onClick={() => toggle(h.id)}
            className={cn(
              "relative flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 text-xl transition-colors",
              h.done ? "border-income-fill bg-income-fill/15" : "border-input hover:border-income-fill",
            )}
          >
            <span aria-hidden>{h.icon}</span>
            <span className="w-full truncate px-1 text-[10px] font-medium text-muted-foreground">{h.label}</span>
            {h.done && (
              <Check className="absolute right-1 top-1 size-3.5 text-income" strokeWidth={3} aria-hidden />
            )}
          </button>
        ))}
      </div>
      {!habits.length && (
        <p className="text-sm text-muted-foreground">
          <Link href="/habits" className="text-primary underline">
            Add habits
          </Link>{" "}
          to track them here.
        </p>
      )}
    </Card>
  );
}
