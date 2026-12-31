import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { QuickAdd } from "@/components/quick-add";
import { requireSession } from "@/lib/auth";
import { descriptionHistory } from "@/lib/data/transactions";
import { getMasters } from "@/lib/data/workspace";

async function QuickAddLoader() {
  const { workspaceId } = await requireSession();
  const m = getMasters(workspaceId);
  const history = descriptionHistory(workspaceId).map(({ latest: _latest, ...h }) => h);
  return (
    <QuickAdd
      categories={m.categories.map(({ name, tone }) => ({ name, tone }))}
      banks={m.banks.map(({ name, tone }) => ({ name, tone }))}
      history={history}
    />
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      {children}
      <Suspense fallback={null}>
        <QuickAddLoader />
      </Suspense>
    </AppShell>
  );
}
