"use client";
import { usePathname, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { openQuickAdd } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import type { Period } from "@/lib/dates";

export function PeriodSwitch({ value }: { value: Period }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <Segmented
      label="Period"
      value={value}
      onChange={(v) => router.replace(v === "month" ? path : `${path}?p=${v}`, { scroll: false })}
      options={[
        { value: "today", label: "Today" },
        { value: "month", label: "Month" },
        { value: "fy", label: "FY" },
      ]}
    />
  );
}

export function AddEntryButton() {
  return (
    <Button onClick={() => openQuickAdd()}>
      <Plus className="size-4" aria-hidden /> Income / Expense
    </Button>
  );
}
