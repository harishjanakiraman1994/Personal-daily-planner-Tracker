import { requireSession } from "@/lib/auth";
import { listTransactions, parseTxFilters } from "@/lib/data/transactions";
import { today } from "@/lib/dates";

const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
// Prevent spreadsheet formula injection from descriptions.
const safe = (v: string) => esc(/^[=+\-@]/.test(v) ? `'${v}` : v);

export async function GET(req: Request) {
  const { workspaceId } = await requireSession();
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const rows = listTransactions(workspaceId, parseTxFilters(sp), 100_000);
  const lines = [
    "Date,Description,Category,Type,Amount,Bank",
    ...rows.map((r) =>
      [r.txDate, safe(r.description), safe(r.category), r.type, (r.amount / 100).toFixed(2), safe(r.bankMode)].join(","),
    ),
  ];
  return new Response("\uFEFF" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ledger-${today()}.csv"`,
    },
  });
}
