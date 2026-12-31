"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Archive, ArchiveRestore, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { Habit } from "@/db/schema";
import { cn } from "@/lib/utils";
import { moveHabit, saveHabit, setHabitActive } from "./actions";

const inputCls = "min-h-11 rounded-md border border-input bg-card px-2 text-base";

export function ManageHabits({ habits }: { habits: Habit[] }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [icon, setIcon] = useState("✅");
  const [label, setLabel] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) toast({ message: res.error ?? "Failed", tone: "error" });
      router.refresh();
    });

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Settings2 className="size-4" aria-hidden /> Edit habits
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Edit habits">
        <ul className="space-y-2">
          {habits.map((h, i) => (
            <li key={h.id} className={cn("flex items-center gap-2", !h.isActive && "opacity-50")}>
              <input
                aria-label={`Icon for ${h.label}`}
                defaultValue={h.icon}
                className={cn(inputCls, "w-14 text-center text-xl")}
                onBlur={(e) => e.target.value !== h.icon && run(() => saveHabit({ id: h.id, icon: e.target.value, label: h.label }))}
              />
              <input
                aria-label={`Name for ${h.label}`}
                defaultValue={h.label}
                className={cn(inputCls, "min-w-0 flex-1")}
                onBlur={(e) => e.target.value !== h.label && run(() => saveHabit({ id: h.id, icon: h.icon, label: e.target.value }))}
              />
              <Button variant="ghost" size="icon" aria-label={`Move ${h.label} up`} disabled={i === 0 || pending} onClick={() => run(() => moveHabit(h.id, -1))}>
                <ArrowUp className="size-4" aria-hidden />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Move ${h.label} down`} disabled={i === habits.length - 1 || pending} onClick={() => run(() => moveHabit(h.id, 1))}>
                <ArrowDown className="size-4" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={h.isActive ? `Archive ${h.label}` : `Restore ${h.label}`}
                onClick={() => run(() => setHabitActive(h.id, !h.isActive))}
              >
                {h.isActive ? <Archive className="size-4" aria-hidden /> : <ArchiveRestore className="size-4" aria-hidden />}
              </Button>
            </li>
          ))}
        </ul>
        <form
          className="mt-4 flex items-center gap-2 border-t border-border pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const r = await saveHabit({ icon, label });
              if (r.ok) setLabel("");
              return r;
            });
          }}
        >
          <input aria-label="New habit icon" value={icon} onChange={(e) => setIcon(e.target.value)} className={cn(inputCls, "w-14 text-center text-xl")} />
          <input aria-label="New habit name" placeholder="New habit" value={label} onChange={(e) => setLabel(e.target.value)} className={cn(inputCls, "min-w-0 flex-1")} />
          <Button type="submit" disabled={!label.trim() || pending}>
            Add
          </Button>
        </form>
        <p className="mt-3 text-xs text-muted-foreground">Archived habits keep their history but hide from the grid.</p>
      </Sheet>
    </>
  );
}
