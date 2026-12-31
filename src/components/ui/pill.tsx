import { cn } from "@/lib/utils";

export function Pill({
  tone = "slate",
  className,
  children,
}: {
  tone?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      data-tone={tone}
      className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", className)}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, string> = {
  PAID: "income",
  APPROVED: "income",
  CONVERTED: "primary",
  PARTIAL: "warn",
  SENT: "warn",
  UNPAID: "expense",
  REJECTED: "expense",
  DRAFT: "slate",
};

export function StatusPill({ status }: { status: string }) {
  return <Pill tone={STATUS_TONE[status] ?? "slate"}>{status.charAt(0) + status.slice(1).toLowerCase()}</Pill>;
}

export function TypePill({ type }: { type: "INCOME" | "EXPENSE" }) {
  return type === "INCOME" ? <Pill tone="income">+ Income</Pill> : <Pill tone="expense">− Expense</Pill>;
}
