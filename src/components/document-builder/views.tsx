import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardList, FileText, Lock, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/display";
import { StatusPill } from "@/components/ui/pill";
import { requireSession } from "@/lib/auth";
import { getDocument, itemHistory, listDocuments, suggestDocNumber, type DocType } from "@/lib/data/documents";
import { getClients, getMasters } from "@/lib/data/workspace";
import { fmtDate, today } from "@/lib/dates";
import { formatINR, lineTotal, percent } from "@/lib/money";
import { cn } from "@/lib/utils";
import { DocumentBuilder, type BuilderInitial } from "./document-builder";
import { DocumentActions } from "./document-actions";
import { ESTIMATE_STATUSES, INVOICE_STATUSES } from "@/db/schema";

const base = (t: DocType) => (t === "INVOICE" ? "/invoices" : "/estimates");
const noun = (t: DocType) => (t === "INVOICE" ? "Invoice" : "Estimate");

export async function DocumentList({ docType, status }: { docType: DocType; status?: string }) {
  const { workspaceId } = await requireSession();
  const valid = (docType === "INVOICE" ? INVOICE_STATUSES : ESTIMATE_STATUSES) as readonly string[];
  const st = status && valid.includes(status) ? status : undefined;
  const docs = listDocuments(workspaceId, docType, st);
  const Icon = docType === "INVOICE" ? FileText : ClipboardList;

  return (
    <>
      <PageHeader
        title={`${noun(docType)}s`}
        actions={
          <ButtonLink href={`${base(docType)}/new`}>
            <Plus className="size-4" aria-hidden /> New {noun(docType).toLowerCase()}
            <kbd className="ml-1 hidden rounded bg-white/20 px-1.5 text-xs md:inline">{docType === "INVOICE" ? "I" : "E"}</kbd>
          </ButtonLink>
        }
      />
      {docType === "ESTIMATE" && (
        <p className="mb-3 text-sm text-muted-foreground">
          Estimates never count towards revenue or profit until you convert them to an invoice.
        </p>
      )}
      <nav aria-label="Filter by status" className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
        {[undefined, ...valid].map((s) => (
          <Link
            key={s ?? "all"}
            href={s ? `${base(docType)}?status=${s}` : base(docType)}
            aria-current={st === s ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm sm:min-h-8",
              st === s ? "border-primary bg-primary/10 text-primary" : "border-input text-muted-foreground hover:bg-muted",
            )}
          >
            {s ? s.charAt(0) + s.slice(1).toLowerCase() : "All"}
          </Link>
        ))}
      </nav>
      <Card className="overflow-hidden">
        {!docs.length ? (
          <EmptyState
            icon={<Icon className="size-10" />}
            title={st ? "Nothing with this status." : `No ${noun(docType).toLowerCase()}s yet.`}
            action={
              !st && (
                <ButtonLink href={`${base(docType)}/new`}>Create your first {noun(docType).toLowerCase()}</ButtonLink>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {docs.map((d) => (
              <li key={d.id}>
                <Link
                  href={`${base(docType)}/${d.id}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.clientName}</p>
                    <p className="num text-xs text-muted-foreground">
                      {d.docNumber} · {fmtDate(d.docDate)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="num font-semibold">{formatINR(d.totalSelling)}</span>
                    <div className="flex items-center gap-2">
                      {docType === "INVOICE" && d.status === "PARTIAL" && (
                        <span className="num text-xs text-muted-foreground">
                          Due {formatINR(d.totalSelling - d.amountPaid)}
                        </span>
                      )}
                      <StatusPill status={d.status} />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export async function NewDocument({ docType, fromId }: { docType: DocType; fromId?: string }) {
  const { workspaceId } = await requireSession();
  const source = fromId ? getDocument(workspaceId, fromId) : null;
  const initial: BuilderInitial = {
    docNumber: suggestDocNumber(workspaceId, docType),
    docDate: today(),
    clientName: source?.doc.clientName ?? "",
    clientPhone: source?.doc.clientPhone ?? "",
    clientAddress: source?.doc.clientAddress ?? "",
    clientGstin: source?.doc.clientGstin ?? "",
    notes: source?.doc.notes ?? "",
    items: source?.items ?? [],
  };
  return (
    <>
      <PageHeader title={`New ${noun(docType).toLowerCase()}`} />
      <BuilderData workspaceId={workspaceId} docType={docType} initial={initial} />
    </>
  );
}

export async function EditDocument({ docType, id }: { docType: DocType; id: string }) {
  const { workspaceId } = await requireSession();
  const full = getDocument(workspaceId, id);
  if (!full || full.doc.docType !== docType) notFound();
  const { doc, items } = full;
  return (
    <>
      <PageHeader title={`Edit ${doc.docNumber}`} />
      <BuilderData
        workspaceId={workspaceId}
        docType={docType}
        initial={{
          id: doc.id,
          docNumber: doc.docNumber,
          docDate: doc.docDate,
          clientName: doc.clientName,
          clientPhone: doc.clientPhone ?? "",
          clientAddress: doc.clientAddress ?? "",
          clientGstin: doc.clientGstin ?? "",
          notes: doc.notes ?? "",
          items,
        }}
      />
    </>
  );
}

function BuilderData({
  workspaceId,
  docType,
  initial,
}: {
  workspaceId: string;
  docType: DocType;
  initial: BuilderInitial;
}) {
  const clients = getClients(workspaceId).map(({ name, phone, address, gstin }) => ({ name, phone, address, gstin }));
  const items = itemHistory(workspaceId).map(({ latest: _l, ...x }) => x);
  return (
    <DocumentBuilder
      docType={docType}
      initial={{ ...initial, items: initial.items.map(({ itemType, description, qty, purchaseRate, sellingRate }) => ({ itemType, description, qty, purchaseRate, sellingRate })) }}
      clients={clients}
      itemHistory={items}
    />
  );
}

export async function DocumentDetail({ docType, id }: { docType: DocType; id: string }) {
  const { workspaceId } = await requireSession();
  const full = getDocument(workspaceId, id);
  if (!full || full.doc.docType !== docType) notFound();
  const { doc, items, payments } = full;
  const masters = getMasters(workspaceId);
  const balance = doc.totalSelling - doc.amountPaid;
  const profit = doc.totalProfit ?? doc.totalSelling - doc.totalPurchase;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={base(docType)} className="text-sm text-muted-foreground hover:underline">
            ← {noun(docType)}s
          </Link>
          <h1 className="mt-1 flex items-center gap-2 text-xl font-semibold sm:text-2xl">
            {doc.docNumber} <StatusPill status={doc.status} />
          </h1>
          <p className="num text-sm text-muted-foreground">
            {doc.clientName} · {fmtDate(doc.docDate)}
          </p>
          {doc.convertedFromId && (
            <Link href={`/estimates/${doc.convertedFromId}`} className="text-xs text-primary hover:underline">
              Converted from an estimate
            </Link>
          )}
          {doc.convertedToId && (
            <Link href={`/invoices/${doc.convertedToId}`} className="text-xs text-primary hover:underline">
              View the invoice →
            </Link>
          )}
        </div>
      </div>

      <DocumentActions
        doc={{
          id: doc.id,
          docType: doc.docType,
          docNumber: doc.docNumber,
          status: doc.status,
          clientName: doc.clientName,
          clientPhone: doc.clientPhone,
          total: doc.totalSelling,
          balance,
          convertedToId: doc.convertedToId,
        }}
        payments={payments}
        banks={masters.banks.map(({ name, tone }) => ({ name, tone }))}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="overflow-x-auto" tabIndex={0} role="region" aria-label="Line items">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">Item</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Qty</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Rate</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-t border-border">
                  <td className="px-4 py-2">
                    {i.description}
                    <span className="ml-2 text-xs text-muted-foreground">{i.itemType === "PRODUCT" ? "Product" : "Service"}</span>
                  </td>
                  <td className="num px-4 py-2 text-right">{i.qty}</td>
                  <td className="num px-4 py-2 text-right">{formatINR(i.sellingRate)}</td>
                  <td className="num px-4 py-2 text-right font-medium">{formatINR(lineTotal(i.qty, i.sellingRate))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border">
                <th scope="row" colSpan={3} className="px-4 py-2 text-right font-medium">Total</th>
                <td className="num px-4 py-2 text-right text-base font-semibold">{formatINR(doc.totalSelling)}</td>
              </tr>
              {docType === "INVOICE" && doc.amountPaid > 0 && (
                <>
                  <tr>
                    <th scope="row" colSpan={3} className="px-4 py-1 text-right font-normal text-muted-foreground">Paid</th>
                    <td className="num px-4 py-1 text-right text-income">{formatINR(doc.amountPaid)}</td>
                  </tr>
                  <tr>
                    <th scope="row" colSpan={3} className="px-4 py-1 pb-3 text-right font-medium">Balance due</th>
                    <td className="num px-4 py-1 pb-3 text-right font-semibold">{formatINR(balance)}</td>
                  </tr>
                </>
              )}
            </tfoot>
          </table>
          {doc.notes && <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">{doc.notes}</p>}
        </Card>

        <div className="rounded-xl border border-dashed border-warn/60 bg-warn/5 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-warn">
            <Lock className="size-4" aria-hidden /> Internal only
          </p>
          <dl className="num mt-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Client total</dt>
              <dd className="font-semibold">{formatINR(doc.totalSelling)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Your purchase cost</dt>
              <dd>{formatINR(doc.totalPurchase)}</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-1">
              <dt className="text-muted-foreground">Net profit</dt>
              <dd className={cn("font-semibold", profit >= 0 ? "text-income" : "text-expense")}>
                {formatINR(profit)} ({percent(profit, doc.totalSelling)}%)
              </dd>
            </div>
          </dl>
          {items.some((i) => i.itemType === "PRODUCT") && (
            <ul className="mt-3 space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
              {items
                .filter((i) => i.itemType === "PRODUCT")
                .map((i) => (
                  <li key={i.id} className="num flex justify-between gap-2">
                    <span className="truncate">{i.description}</span>
                    <span>
                      {formatINR(i.purchaseRate)} → {formatINR(i.sellingRate)}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
