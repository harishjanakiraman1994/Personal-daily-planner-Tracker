import { Suspense } from "react";
import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Card, PageHeader, PageSkeleton } from "@/components/ui/display";
import { requireSession } from "@/lib/auth";
import { getMasters, getWorkspace } from "@/lib/data/workspace";
import { BrandingUploads, MasterList, PinForm, ProfileForm } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };

function Section({ id, title, desc, children }: { id: string; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-3 md:grid-cols-[220px_1fr]">
      <div>
        <h2 id={id} className="font-semibold">{title}</h2>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      <Card className="p-4">{children}</Card>
    </section>
  );
}

async function SettingsContent() {
  const { workspaceId } = await requireSession();
  const ws = getWorkspace(workspaceId);
  const masters = getMasters(workspaceId);
  const pick = (k: "categories" | "banks") => masters[k].map(({ id, name, tone }) => ({ id, name, tone }));

  return (
    <div className="space-y-8">
      <Section id="profile" title="Business profile" desc="Printed on your invoices and estimates.">
        <ProfileForm settings={ws.settings} />
      </Section>
      <Section id="branding" title="Branding" desc="PNG, JPG or WebP up to 2 MB. Shown on PDFs.">
        <BrandingUploads
          images={{ headerLogo: ws.settings.headerLogo, footerLogo: ws.settings.footerLogo, upiQr: ws.settings.upiQr }}
          hasUpiId={Boolean(ws.settings.upiId)}
        />
      </Section>
      <Section id="categories" title="Categories" desc="Shown as one-tap chips when adding entries.">
        <MasterList kind="CATEGORY" items={pick("categories")} />
      </Section>
      <Section id="banks" title="Banks & payment modes">
        <MasterList kind="BANK" items={pick("banks")} />
      </Section>
      <Section id="security" title="PIN" desc="Used to unlock the app on a new device.">
        <PinForm />
      </Section>
      <Section id="data" title="Backup" desc="Your data lives in one SQLite file on your server.">
        <div className="flex flex-wrap gap-2">
          <a href="/api/backup" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
            <Download className="size-4" aria-hidden /> Download full backup (.zip)
          </a>
          <a href="/api/transactions/csv" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-input bg-card px-4 text-sm font-medium hover:bg-muted">
            <Download className="size-4" aria-hidden /> Ledger CSV
          </a>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          The zip has the database and your uploaded images. To restore, follow README.txt inside it.
        </p>
      </Section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <Suspense fallback={<PageSkeleton />}>
        <SettingsContent />
      </Suspense>
    </>
  );
}
