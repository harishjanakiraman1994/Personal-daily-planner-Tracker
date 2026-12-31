"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { Pill } from "@/components/ui/pill";
import { useToast } from "@/components/ui/toast";
import type { WorkspaceSettings } from "@/db/schema";
import { TONES, cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/validators";
import {
  addMaster,
  changePin,
  deleteMaster,
  removeBranding,
  saveProfile,
  updateMasterTone,
  uploadBranding,
} from "./actions";

function useResultToast(state: ActionResult) {
  const toast = useToast();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    toast(state.ok ? { message: state.message ?? "Saved" } : { message: state.error, tone: "error" });
  }, [state, toast]);
}

export function ProfileForm({ settings: s }: { settings: WorkspaceSettings }) {
  const [state, action, pending] = useActionState(saveProfile, { ok: true });
  useResultToast(state);
  const err = (k: string) => (!state.ok ? state.fields?.[k] : undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Input label="Business name" name="businessName" defaultValue={s.businessName} error={err("businessName")} required />
      <Input label="Tagline" name="tagline" defaultValue={s.tagline} />
      <Input label="Phone" name="phone" type="tel" defaultValue={s.phone} />
      <Input label="Email" name="email" type="email" defaultValue={s.email} error={err("email")} />
      <Textarea label="Address" name="address" defaultValue={s.address} className="sm:col-span-2" />
      <Input label="PAN" name="pan" defaultValue={s.pan} error={err("pan")} />
      <Input label="GSTIN (optional)" name="gstin" defaultValue={s.gstin} error={err("gstin")} hint="With a GSTIN, invoices are titled TAX INVOICE." />
      <Input
        label="UPI ID"
        name="upiId"
        defaultValue={s.upiId}
        error={err("upiId")}
        hint="Adds a pay-exact-amount QR to unpaid invoices."
        placeholder="yourname@okhdfc"
      />
      <Textarea label="Bank details" name="bankDetails" defaultValue={s.bankDetails} placeholder="A/c, IFSC, branch" />
      <Textarea label="Terms & conditions" name="terms" defaultValue={s.terms} className="sm:col-span-2" />
      <Input label="Invoice prefix" name="invoicePrefix" defaultValue={s.invoicePrefix} hint="{YYYY} becomes the year: INV-2026-0001" />
      <Input label="Estimate prefix" name="estimatePrefix" defaultValue={s.estimatePrefix} />
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}

const BRAND = [
  { key: "headerLogo", label: "Header logo" },
  { key: "footerLogo", label: "Signature / stamp" },
  { key: "upiQr", label: "UPI QR image" },
] as const;

export function BrandingUploads({
  images,
  hasUpiId,
}: {
  images: Record<(typeof BRAND)[number]["key"], string | undefined>;
  hasUpiId: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {BRAND.map(({ key, label }) => {
        const img = images[key];
        return (
          <div key={key} className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <label
              className={cn(
                "relative grid h-28 cursor-pointer place-items-center overflow-hidden rounded-lg border-2 border-dashed border-input hover:bg-muted focus-within:ring-2 focus-within:ring-primary",
                pending && "opacity-60",
              )}
            >
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/files/${img}`} alt={label} className="max-h-24 max-w-full object-contain" />
              ) : (
                <span className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
                  <ImagePlus className="size-6" aria-hidden /> Upload
                </span>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label={`Upload ${label}`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const fd = new FormData();
                  fd.set("file", file);
                  start(async () => {
                    const res = await uploadBranding(key, fd);
                    toast(res.ok ? { message: res.message ?? "Saved" } : { message: res.error, tone: "error" });
                    router.refresh();
                  });
                  e.target.value = "";
                }}
              />
            </label>
            {img && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  start(async () => {
                    await removeBranding(key);
                    router.refresh();
                  })
                }
              >
                <Trash2 className="size-4" aria-hidden /> Remove
              </Button>
            )}
            {key === "upiQr" && hasUpiId && (
              <p className="text-xs text-muted-foreground">Your UPI ID is set, so a QR with the exact amount is generated instead.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function MasterList({
  kind,
  items,
}: {
  kind: "CATEGORY" | "BANK";
  items: { id: string; name: string; tone: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [tone, setTone] = useState<string>("slate");
  const [editing, setEditing] = useState<string | null>(null);

  const run = (fn: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) toast({ message: res.error, tone: "error" });
      else after?.();
      router.refresh();
    });

  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {items.map((i) => (
          <li key={i.id} className="flex items-center">
            <button
              type="button"
              onClick={() => setEditing(editing === i.id ? null : i.id)}
              aria-expanded={editing === i.id}
              aria-label={`Edit ${i.name}`}
              className="rounded-md"
            >
              <Pill tone={i.tone} className="min-h-9 px-3 text-sm">
                {i.name}
              </Pill>
            </button>
            {editing === i.id && (
              <div className="ml-1 flex items-center gap-1 rounded-md border border-border bg-card p-1 shadow-sm">
                {TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    data-tone={t}
                    aria-label={`Colour ${t}`}
                    aria-pressed={i.tone === t}
                    className={cn("size-7 rounded-full", i.tone === t && "ring-2 ring-current")}
                    onClick={() => run(() => updateMasterTone(i.id, t))}
                  />
                ))}
                <button
                  type="button"
                  aria-label={`Remove ${i.name}`}
                  className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:text-expense"
                  onClick={() => run(() => deleteMaster(i.id), () => setEditing(null))}
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addMaster({ kind, name, tone }), () => setName(""));
        }}
      >
        <Input
          label={kind === "CATEGORY" ? "New category" : "New bank / mode"}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-40 flex-1"
        />
        <div role="radiogroup" aria-label="Colour" className="flex min-h-11 items-center gap-1">
          {TONES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tone === t}
              aria-label={t}
              data-tone={t}
              onClick={() => setTone(t)}
              className={cn("size-7 rounded-full", tone === t && "ring-2 ring-current")}
            />
          ))}
        </div>
        <Button type="submit" disabled={!name.trim() || pending}>
          Add
        </Button>
      </form>
    </div>
  );
}

export function PinForm() {
  const [state, action, pending] = useActionState(changePin, { ok: true });
  useResultToast(state);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      {(["currentPin", "newPin", "confirmPin"] as const).map((n) => (
        <Input
          key={n}
          label={n === "currentPin" ? "Current PIN" : n === "newPin" ? "New PIN" : "Confirm new PIN"}
          name={n}
          type="password"
          inputMode="numeric"
          maxLength={6}
          autoComplete={n === "currentPin" ? "current-password" : "new-password"}
          required
        />
      ))}
      <div className="sm:col-span-3">
        <Button type="submit" variant="secondary" disabled={pending}>
          Change PIN
        </Button>
      </div>
    </form>
  );
}
