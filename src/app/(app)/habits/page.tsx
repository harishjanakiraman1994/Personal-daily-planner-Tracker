import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader, PageSkeleton } from "@/components/ui/display";
import { requireSession } from "@/lib/auth";
import { listHabits, listGoals, monthView } from "@/lib/data/habits";
import { goalProgress } from "@/lib/data/reports";
import { MONTH_NAMES, parseISO, today } from "@/lib/dates";
import { HabitGrid } from "./habit-grid";
import { GoalsCard } from "./goals-card";
import { ManageHabits } from "./manage-habits";

export const metadata: Metadata = { title: "Habits" };

const navCls = "inline-flex size-11 items-center justify-center rounded-md border border-input bg-card hover:bg-muted";

async function HabitsContent({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { workspaceId } = await requireSession();
  const { m } = await searchParams;
  const t = parseISO(today());
  const [year, month] = /^\d{4}-\d{2}$/.test(m ?? "")
    ? m!.split("-").map(Number)
    : [t.getFullYear(), t.getMonth() + 1];
  const view = monthView(workspaceId, year, month);
  const goals = goalProgress(workspaceId, listGoals(workspaceId, year));
  const prev = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;

  return (
    <>
      <PageHeader
        title="Habits & goals"
        actions={
          <>
            <Link href={`/habits?m=${prev}`} className={navCls} aria-label="Previous month">
              <ChevronLeft className="size-5" aria-hidden />
            </Link>
            <span className="min-w-32 text-center text-sm font-medium">
              {MONTH_NAMES[month - 1]} {year}
            </span>
            <Link href={`/habits?m=${next}`} className={navCls} aria-label="Next month">
              <ChevronRight className="size-5" aria-hidden />
            </Link>
            <ManageHabits habits={listHabits(workspaceId, true)} />
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <HabitGrid
          key={`${year}-${month}`}
          year={year}
          monthName={MONTH_NAMES[month - 1]}
          habits={view.habits.map(({ id, icon, label }) => ({ id, icon, label }))}
          days={view.days}
          ticks={view.ticks}
          monthCounts={view.month.counts}
          yearCounts={view.year.counts}
          monthDays={view.month.days}
          yearDays={view.year.days}
          today={today()}
        />
        <GoalsCard year={year} goals={goals} />
      </div>
    </>
  );
}

export default function HabitsPage(props: { searchParams: Promise<{ m?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HabitsContent {...props} />
    </Suspense>
  );
}
