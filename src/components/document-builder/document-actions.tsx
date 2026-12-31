"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, Copy, Download, IndianRupee, Pencil, Share2, Trash2, X } from "lucide-react";
import {
  addPayment,
  convertEstimate,
  deleteDocument,
  deletePayment,
  restoreDocument,
  setEstimateStatus,
} from "@/app/(app)/invoices/actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, MoneyInput } from "@/components/ui/field";
import { ChipPicker } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { Payment } from "@/db/schema";
import { fmtDate, today } from "@/lib/dates";
import { formatINR, paiseToInput, toPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

type Doc = {
  id: string;
  docType: "INVOICE" | "ESTIMATE";
  docNumber: string;
  status: string;
  clientName: string;
  clientPhone: string | null;
  total: number;
  balance: number;
  convertedToId: string | null;
};

export function DocumentActions({
  doc,
  payments,
  banks,
}: {
  doc: Doc;
  payments: Payment[];
  banks: { name: string; tone: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [payOpen, setPayOpen] = useState(false);
  const base = doc.docType === "INVOICE" ? "/invoices" : "/estimates";
  const pdfUrl = `/api/documents/${doc.id}/pdf`;

  const share = async () => {
    const text = `${doc.docType === "INVOICE" ? "Invoice" : "Estimate"} ${doc.docNumber} for ${formatINR(doc.total)}${
      doc.docType === "INVOICE" && doc.balance > 0 && doc.balance < doc.total ? ` (balance ${formatINR(doc.balance)})` : ""
    }`;
    try {
      const res = await fetch(pdfUrl);
      const blob = await res.blob();
      const file = new File([blob], `${doc.docNumber}.pdf`, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: doc.docNumber, text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    // Fallback: WhatsApp text message (PDF downloaded separately).
    const phone = (doc.clientPhone ?? "").replace(/\D/g, "");
    const to = phone.length === 10 ? `91${phone}` : phone;
    window.open(`https://wa.me/${to}?text=${encodeURIComponent(`Hi ${doc.clientName}, ${text}.`)}`, "_blank", "noopener");
  };

  const remove = () =>
    start(async () => {
      const res = await deleteDocument(doc.id);
      if (!res.ok) return toast({ message: res.error, tone: "error" });
      router.push(base);
      toast({
        message: `Deleted ${doc.docNumber}`,
        action: {
          label: "Undo",
          onClick: async () => {
            await restoreDocument(doc.id);
            router.push(`${base}/${doc.id}`);
          },
        },
      });
    });

  const convert = () =>
    start(async () => {
      const res = await convertEstimate(doc.id);
      if (!res.ok) return toast({ message: res.error, tone: "error" });
      toast({ message: res.message ?? "Converted" });
      router.push(`/invoices/${res.data!.id}`);
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {doc.docType === "INVOICE" && doc.balance > 0 && (
          <Button onClick={() => setPayOpen(true)}>
            <IndianRupee className="size-4" aria-hidden /> Mark paid
          </Button>
        )}
        {doc.docType === "ESTIMATE" && !doc.convertedToId && (
          <Button onClick={convert} disabled={pending}>
            <ArrowRightLeft className="size-4" aria-hidden /> Convert to invoice
          </Button>
        )}
        <Button variant="secondary" onClick={share}>
          <Share2 className="size-4" aria-hidden /> Share
        </Button>
        <a href={`${pdfUrl}?download=1`} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-input bg-card px-4 text-sm font-medium hover:bg-muted">
          <Download className="size-4" aria-hidden /> PDF
        </a>
        <ButtonLink variant="secondary" href={`${base}/${doc.id}/edit`}>
          <Pencil className="size-4" aria-hidden /> Edit
        </ButtonLink>
        <ButtonLink variant="ghost" href={`${base}/new?from=${doc.id}`} aria-label="Duplicate">
          <Copy className="size-4" aria-hidden /> <span className="hidden sm:inline">Duplicate</span>
        </ButtonLink>
        <Button variant="danger" onClick={remove} disabled={pending} aria-label={`Delete ${doc.docNumber}`}>
          <Trash2 className="size-4" aria-hidden />
        </Button>
      </div>

      {doc.docType === "ESTIMATE" && doc.status !== "CONVERTED" && (
        <div role="radiogroup" aria-label="Estimate status" className="flex flex-wrap gap-2">
          {["DRAFT", "SENT", "APPROVED", "REJECTED"].map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={doc.status === s}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await setEstimateStatus(doc.id, s);
                  if (!res.ok) toast({ message: res.error, tone: "error" });
                  router.refresh();
                })
              }
              className={cn(
                "min-h-11 rounded-full border px-3 text-sm sm:min-h-8",
                doc.status === s ? "border-primary bg-primary/10 text-primary" : "border-input text-muted-foreground hover:bg-muted",
              )}
            >
              {s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      )}

      {doc.docType === "INVOICE" && payments.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Payments (also in your ledger)</p>
          <ul className="space-y-1">
            {payments.map((p) => (
              <li key={p.id} className="num flex items-center justify-between gap-2 text-sm">
                <span>
                  {fmtDate(p.payDate)} · {p.bankMode}
                </span>
                <span className="flex items-center gap-1">
                  <span className="font-medium text-income">{formatINR(p.amount)}</span>
                  <button
                    type="button"
                    aria-label={`Remove payment of ${formatINR(p.amount)}`}
                    className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:text-expense"
                    onClick={() =>
                      start(async () => {
                        const res = await deletePayment(p.id);
                        toast(res.ok ? { message: res.message ?? "Removed" } : { message: res.error, tone: "error" });
                        router.refresh();
                      })
                    }
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {doc.docType === "INVOICE" && (
        <PaymentSheet key={doc.balance} open={payOpen} onClose={() => setPayOpen(false)} doc={doc} banks={banks} />
      )}
    </div>
  );
}

function PaymentSheet({
  open,
  onClose,
  doc,
  banks,
}: {
  open: boolean;
  onClose: () => void;
  doc: Doc;
  banks: { name: string; tone: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [amount, setAmount] = useState(paiseToInput(doc.balance));
  const [bank, setBank] = useState(banks[0]?.name ?? "");
  const [date, setDate] = useState(today());
  const [error, setError] = useState<string>();

  return (
    <Sheet open={open} onClose={onClose} title={`Payment for ${doc.docNumber}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await addPayment({ documentId: doc.id, amount: toPaise(amount) || 0, payDate: date, bankMode: bank });
            if (!res.ok) {
              setError(res.error);
              return;
            }
            toast({ message: res.message ?? "Saved" });
            onClose();
            router.refresh();
          });
        }}
      >
        <MoneyInput
          big
          data-autofocus
          label={`Amount (balance ${formatINR(doc.balance)})`}
          value={amount}
          error={error}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
        />
        <ChipPicker label="Received via" value={bank} onChange={setBank} options={banks} />
        <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Saving…" : "Save payment"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">An income entry is added to your ledger automatically.</p>
      </form>
    </Sheet>
  );
}
