"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Target, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, ProgressBar } from "@/components/ui/display";
import { Input, Select } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { Goal } from "@/db/schema";
import { formatINR, paiseToInput, toPaise } from "@/lib/money";
import { deleteGoal, saveGoal } from "./actions";

type GoalP = Goal & { pct: number };
const KIND_LABEL = {
  REVENUE: "Revenue (ledger income)",
  PROFIT: "Invoice profit",
  HABIT: "Habit consistency %",
  CUSTOM: "Custom number",
};

const fmt = (g: Pick<Goal, "kind">, v: number) =>
  g.kind === "REVENUE" || g.kind === "PROFIT" ? formatINR(v, { short: true }) : g.kind === "HABIT" ? `${v}%` : String(v);

export function GoalsCard({ year, goals }: { year: number; goals: GoalP[] }) {
  const [editing, setEditing] = useState<Partial<Goal> | null>(null);
  return (
    <Card className="h-fit p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          <Target className="size-4 text-primary" aria-hidden /> {year} goals
        </h2>
        <Button variant="ghost" size="icon" aria-label="Add goal" onClick={() => setEditing({ year, kind: "REVENUE" })}>
          <Plus className="size-5" aria-hidden />
        </Button>
      </div>
      {!goals.length && <p className="text-sm text-muted-foreground">No goals for {year} yet.</p>}
      <ul className="space-y-4">
        {goals.map((g) => (
          <li key={g.id}>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-sm font-medium">{g.label}</span>
              <button
                type="button"
                className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                aria-label={`Edit goal ${g.label}`}
                onClick={() => setEditing(g)}
              >
                <Pencil className="size-4" aria-hidden />
              </button>
            </div>
            <ProgressBar pct={g.pct} label={`${g.label} progress`} />
            <p className="num mt-1 text-xs text-muted-foreground">
              {fmt(g, g.current)} of {fmt(g, g.target)} · {g.pct}%
            </p>
          </li>
        ))}
      </ul>
      {editing && <GoalSheet goal={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function GoalSheet({ goal, onClose }: { goal: Partial<Goal>; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<Goal["kind"]>(goal.kind ?? "REVENUE");
  const money = kind === "REVENUE" || kind === "PROFIT";
  const [label, setLabel] = useState(goal.label ?? "");
  const [target, setTarget] = useState(goal.target ? (money ? paiseToInput(goal.target) : String(goal.target)) : "");
  const [current, setCurrent] = useState(String(goal.current ?? 0));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = money ? toPaise(target) : Math.round(Number(target));
    start(async () => {
      const res = await saveGoal({
        id: goal.id,
        year: goal.year,
        label: label || KIND_LABEL[kind],
        kind,
        target: Number.isFinite(t) ? t : 0,
        current: Math.max(0, Math.round(Number(current) || 0)),
      });
      if (!res.ok) return toast({ message: res.error, tone: "error" });
      onClose();
      router.refresh();
    });
  };

  return (
    <Sheet open onClose={onClose} title={goal.id ? "Edit goal" : "New goal"}>
      <form className="space-y-4" onSubmit={submit}>
        <Select
          label="Tracks"
          value={kind}
          onChange={(e) => setKind(e.target.value as Goal["kind"])}
          options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <Input label="Name" value={label} placeholder={KIND_LABEL[kind]} onChange={(e) => setLabel(e.target.value)} />
        <Input
          label={money ? "Target (₹)" : kind === "HABIT" ? "Target %" : "Target"}
          inputMode="decimal"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          required
        />
        {kind === "CUSTOM" && (
          <Input label="Current value" inputMode="numeric" value={current} onChange={(e) => setCurrent(e.target.value)} />
        )}
        <div className="flex gap-2">
          {goal.id && (
            <Button
              variant="danger"
              aria-label="Delete goal"
              onClick={() =>
                start(async () => {
                  await deleteGoal(goal.id!);
                  onClose();
                  router.refresh();
                })
              }
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          )}
          <Button type="submit" className="flex-1" disabled={pending}>
            Save goal
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
