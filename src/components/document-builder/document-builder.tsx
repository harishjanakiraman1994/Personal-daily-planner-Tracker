"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Lock, Plus, Trash2 } from "lucide-react";
import { saveDocument } from "@/app/(app)/invoices/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { Input, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { documentTotals, lineProfit } from "@/lib/calc";
import { formatINR, lineTotal, paiseToInput, toPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

export type BuilderItem = {
  key: string;
  itemType: "SERVICE" | "PRODUCT";
  description: string;
  qty: string;
  purchase: string; // rupees as typed
  selling: string;
};

export type BuilderInitial = {
  id?: string;
  docNumber: string;
  docDate: string;
  clientName: string;
  clientPhone: string;
  clientAddress: string;
  clientGstin: string;
  notes: string;
  items: { itemType: "SERVICE" | "PRODUCT"; description: string; qty: number; purchaseRate: number; sellingRate: number }[];
};

type ClientOpt = { name: string; phone: string | null; address: string | null; gstin: string | null };
type ItemOpt = { description: string; itemType: "SERVICE" | "PRODUCT"; purchaseRate: number; sellingRate: number };

const newKey = () => Math.random().toString(36).slice(2);
const blank = (itemType: "SERVICE" | "PRODUCT" = "SERVICE"): BuilderItem => ({
  key: newKey(),
  itemType,
  description: "",
  qty: "1",
  purchase: "",
  selling: "",
});
const num = (s: string) => {
  const n = toPaise(s);
  return Number.isNaN(n) ? 0 : n;
};
const qtyNum = (s: string) => {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const cell = "min-h-11 w-full rounded-md border border-input bg-card px-2 text-base sm:min-h-9 sm:text-sm";

export function DocumentBuilder({
  docType,
  initial,
  clients,
  itemHistory,
}: {
  docType: "INVOICE" | "ESTIMATE";
  initial: BuilderInitial;
  clients: ClientOpt[];
  itemHistory: ItemOpt[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [head, setHead] = useState({
    docNumber: initial.docNumber,
    docDate: initial.docDate,
    clientName: initial.clientName,
    clientPhone: initial.clientPhone,
    clientAddress: initial.clientAddress,
    clientGstin: initial.clientGstin,
    notes: initial.notes,
  });
  const [showClient, setShowClient] = useState(Boolean(initial.clientPhone || initial.clientAddress || initial.clientGstin));
  const [items, setItems] = useState<BuilderItem[]>(
    initial.items.length
      ? initial.items.map((i) => ({
          key: newKey(),
          itemType: i.itemType,
          description: i.description,
          qty: String(i.qty),
          purchase: paiseToInput(i.purchaseRate),
          selling: paiseToInput(i.sellingRate),
        }))
      : [blank()],
  );

  const parsedItems = useMemo(
    () =>
      items.map((i) => ({
        itemType: i.itemType,
        description: i.description.trim(),
        qty: qtyNum(i.qty),
        purchaseRate: i.itemType === "PRODUCT" ? num(i.purchase) : 0,
        sellingRate: num(i.selling),
      })),
    [items],
  );
  const totals = documentTotals(parsedItems);
  const hasProducts = items.some((i) => i.itemType === "PRODUCT");

  const setItem = (key: string, patch: Partial<BuilderItem>) =>
    setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const onItemDescription = (key: string, description: string) => {
    const match = itemHistory.find((h) => h.description.toLowerCase() === description.trim().toLowerCase());
    setItem(
      key,
      match
        ? {
            description,
            itemType: match.itemType,
            purchase: paiseToInput(match.purchaseRate),
            selling: paiseToInput(match.sellingRate),
          }
        : { description },
    );
  };

  const onClientName = (name: string) => {
    const c = clients.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
    setHead((h) =>
      c
        ? {
            ...h,
            clientName: c.name,
            clientPhone: h.clientPhone || c.phone || "",
            clientAddress: h.clientAddress || c.address || "",
            clientGstin: h.clientGstin || c.gstin || "",
          }
        : { ...h, clientName: name },
    );
  };

  const save = () => {
    // Drop fully empty trailing rows so a stray blank row never blocks saving.
    const filled = parsedItems.filter((i, idx) => i.description || i.sellingRate || idx === 0);
    start(async () => {
      const res = await saveDocument({ id: initial.id, docType, ...head, items: filled });
      if (!res.ok) {
        setErrors(res.fields ?? {});
        toast({ message: res.error, tone: "error" });
        return;
      }
      toast({ message: res.message ?? "Saved" });
      router.push(`/${docType === "INVOICE" ? "invoices" : "estimates"}/${res.data!.id}`);
    });
  };

  return (
    <form
      className="space-y-4 pb-24"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          save();
        }
      }}
    >
      {/* Client + meta */}
      <Card className="grid gap-3 p-4 sm:grid-cols-[2fr_1fr_1fr]">
        <div>
          <Input
            label="Client"
            list="client-names"
            placeholder="Search or type a new client"
            value={head.clientName}
            error={errors.clientName}
            onChange={(e) => onClientName(e.target.value)}
            autoComplete="off"
            autoFocus={!initial.id}
          />
          <datalist id="client-names">
            {clients.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
          <button
            type="button"
            className="mt-1 inline-flex min-h-9 items-center gap-1 text-xs text-primary"
            aria-expanded={showClient}
            onClick={() => setShowClient((s) => !s)}
          >
            <ChevronDown className={cn("size-4 transition-transform", showClient && "rotate-180")} aria-hidden />
            Phone, address, GSTIN
          </button>
        </div>
        <Input
          label={docType === "INVOICE" ? "Invoice no." : "Estimate no."}
          value={head.docNumber}
          error={errors.docNumber}
          onChange={(e) => setHead((h) => ({ ...h, docNumber: e.target.value }))}
        />
        <Input
          label="Date"
          type="date"
          value={head.docDate}
          error={errors.docDate}
          onChange={(e) => setHead((h) => ({ ...h, docDate: e.target.value }))}
        />
        {showClient && (
          <div className="grid gap-3 sm:col-span-3 sm:grid-cols-3">
            <Input
              label="Phone"
              type="tel"
              inputMode="tel"
              value={head.clientPhone}
              onChange={(e) => setHead((h) => ({ ...h, clientPhone: e.target.value }))}
            />
            <Input
              label="GSTIN (optional)"
              value={head.clientGstin}
              onChange={(e) => setHead((h) => ({ ...h, clientGstin: e.target.value.toUpperCase() }))}
            />
            <Input
              label="Address"
              value={head.clientAddress}
              onChange={(e) => setHead((h) => ({ ...h, clientAddress: e.target.value }))}
            />
          </div>
        )}
      </Card>

      {/* Items */}
      <Card className="p-2 sm:p-4">
        <div className="mb-2 hidden grid-cols-[110px_1fr_70px_120px_120px_110px_100px_44px] gap-2 px-1 text-xs font-medium text-muted-foreground lg:grid">
          <span>Type</span>
          <span>Item</span>
          <span className="text-right">Qty</span>
          <span className="flex items-center justify-end gap-1">
            <Lock className="size-3" aria-hidden /> Purchase ₹
          </span>
          <span className="text-right">Selling ₹</span>
          <span className="text-right">Total</span>
          <span className="text-right">Profit</span>
          <span />
        </div>
        <datalist id="item-names">
          {itemHistory.map((h) => (
            <option key={h.description} value={h.description} />
          ))}
        </datalist>
        <ul className="space-y-2">
          {items.map((i, idx) => {
            const p = parsedItems[idx];
            const total = lineTotal(p.qty, p.sellingRate);
            const profit = lineProfit(p);
            const n = idx + 1;
            return (
              <li
                key={i.key}
                className="grid grid-cols-6 gap-2 rounded-lg border border-border p-2 lg:grid-cols-[110px_1fr_70px_120px_120px_110px_100px_44px] lg:items-center lg:border-0 lg:p-1"
              >
                <div className="col-span-5 flex rounded-md bg-muted p-0.5 lg:col-span-1" role="radiogroup" aria-label={`Item ${n} type`}>
                  {(["SERVICE", "PRODUCT"] as const).map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      role="radio"
                      aria-checked={i.itemType === tp}
                      onClick={() => setItem(i.key, { itemType: tp })}
                      className={cn(
                        "min-h-10 flex-1 rounded px-1 text-xs font-medium sm:min-h-8",
                        i.itemType === tp ? "bg-card shadow-sm" : "text-muted-foreground",
                      )}
                    >
                      {tp === "SERVICE" ? "Service" : "Product"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setItems((xs) => (xs.length > 1 ? xs.filter((x) => x.key !== i.key) : [blank()]))}
                  aria-label={`Remove item ${n}`}
                  className="col-span-1 inline-flex size-11 items-center justify-center justify-self-end rounded-md text-muted-foreground hover:bg-expense/10 hover:text-expense lg:order-last sm:size-9"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
                <input
                  aria-label={`Item ${n} description`}
                  placeholder={i.itemType === "SERVICE" ? "Service description" : "Product name"}
                  list="item-names"
                  className={cn(cell, "col-span-6 lg:col-span-1", errors[`items.${idx}.description`] && "border-expense")}
                  value={i.description}
                  onChange={(e) => onItemDescription(i.key, e.target.value)}
                />
                <label className="col-span-2 lg:col-span-1">
                  <span className="text-xs text-muted-foreground lg:sr-only">Qty</span>
                  <input
                    aria-label={`Item ${n} quantity`}
                    inputMode="decimal"
                    className={cn(cell, "num text-right")}
                    value={i.qty}
                    onChange={(e) => setItem(i.key, { qty: e.target.value.replace(/[^\d.]/g, "") })}
                  />
                </label>
                <label className={cn("col-span-2 lg:col-span-1", i.itemType === "SERVICE" && "invisible")}>
                  <span className="flex items-center gap-1 text-xs text-warn lg:sr-only">
                    <Lock className="size-3" aria-hidden /> Purchase (internal)
                  </span>
                  <input
                    aria-label={`Item ${n} purchase rate, internal only`}
                    inputMode="decimal"
                    placeholder="0"
                    tabIndex={i.itemType === "SERVICE" ? -1 : 0}
                    disabled={i.itemType === "SERVICE"}
                    className={cn(cell, "num border-dashed border-warn/60 text-right")}
                    value={i.purchase}
                    onChange={(e) => setItem(i.key, { purchase: e.target.value.replace(/[^\d.,]/g, "") })}
                  />
                </label>
                <label className="col-span-2 lg:col-span-1">
                  <span className="text-xs text-muted-foreground lg:sr-only">Selling</span>
                  <input
                    aria-label={`Item ${n} selling rate`}
                    inputMode="decimal"
                    placeholder="0"
                    className={cn(cell, "num text-right", errors[`items.${idx}.sellingRate`] && "border-expense")}
                    value={i.selling}
                    onChange={(e) => setItem(i.key, { selling: e.target.value.replace(/[^\d.,]/g, "") })}
                  />
                </label>
                <p className="num col-span-3 text-sm font-medium lg:col-span-1 lg:text-right">
                  <span className="text-xs font-normal text-muted-foreground lg:hidden">Total </span>
                  {formatINR(total)}
                </p>
                <p
                  className={cn(
                    "num col-span-3 text-right text-sm lg:col-span-1",
                    profit >= 0 ? "text-income" : "text-expense",
                  )}
                >
                  <span className="text-xs text-muted-foreground lg:hidden">Profit </span>
                  {i.itemType === "PRODUCT" ? formatINR(profit) : "—"}
                </p>
              </li>
            );
          })}
        </ul>
        {errors.items && <p className="mt-2 text-xs text-expense">{errors.items}</p>}
        <div className="mt-2 flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setItems((xs) => [...xs, blank("SERVICE")])}>
            <Plus className="size-4" aria-hidden /> Service
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setItems((xs) => [...xs, blank("PRODUCT")])}>
            <Plus className="size-4" aria-hidden /> Product
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Textarea
          label="Notes (printed)"
          value={head.notes}
          onChange={(e) => setHead((h) => ({ ...h, notes: e.target.value }))}
          placeholder="Delivery date, warranty, etc."
        />
        {/* Internal profit summary: never sent to the PDF */}
        <details open className="group rounded-xl border border-dashed border-warn/60 bg-warn/5 p-4">
          <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-sm font-medium">
            <span className="flex items-center gap-2 text-warn">
              <Lock className="size-4" aria-hidden /> Internal only: not on the PDF
            </span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <dl className="num mt-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Client total</dt>
              <dd className="font-semibold">{formatINR(totals.selling)}</dd>
            </div>
            {hasProducts && (
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Your purchase cost</dt>
                <dd>{formatINR(totals.purchase)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-1">
              <dt className="text-muted-foreground">Net profit</dt>
              <dd className={cn("font-semibold", totals.profit >= 0 ? "text-income" : "text-expense")}>
                {formatINR(totals.profit)} ({totals.margin}%)
              </dd>
            </div>
          </dl>
        </details>
      </div>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-border bg-card/95 px-4 py-2 backdrop-blur md:sticky md:bottom-0 md:mx-0 md:rounded-xl md:border">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="num text-lg font-semibold">{formatINR(totals.selling)}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : `Save ${docType === "INVOICE" ? "invoice" : "estimate"}`}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
