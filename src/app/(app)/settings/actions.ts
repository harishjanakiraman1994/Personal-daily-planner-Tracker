"use server";
import { hash, verify } from "@node-rs/argon2";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import type { WorkspaceSettings } from "@/db/schema";
import { requireSession, startSession } from "@/lib/auth";
import { getWorkspace } from "@/lib/data/workspace";
import { MAX_TRIES, clearAttempts, lockMessage, reserveAttempt } from "@/lib/pin-attempts";
import { removeUpload, saveUpload } from "@/lib/uploads";
import { TONES } from "@/lib/utils";
import { fieldErrors, pinSchema, type ActionResult } from "@/lib/validators";

const w = schema.workspaces;
const m = schema.masters;

const opt = (max: number) => z.string().trim().max(max).optional().default("");
const profileSchema = z.object({
  businessName: z.string().trim().min(1, "Add your business name").max(120),
  tagline: opt(160),
  address: opt(400),
  phone: opt(30),
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional().default(""),
  pan: z.union([z.literal(""), z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, "PAN looks like ABCDE1234F")]).optional().default(""),
  gstin: z.union([z.literal(""), z.string().trim().toUpperCase().regex(/^\d{2}[A-Z0-9]{13}$/, "GSTIN is 15 characters")]).optional().default(""),
  upiId: z.union([z.literal(""), z.string().trim().regex(/^[\w.\-]+@[\w.\-]+$/, "UPI ID looks like name@bank")]).optional().default(""),
  bankDetails: opt(500),
  terms: opt(1000),
  invoicePrefix: z.string().trim().min(1).max(20),
  estimatePrefix: z.string().trim().min(1).max(20),
});

export async function saveProfile(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const parsed = profileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields", fields: fieldErrors(parsed.error) };
  const current = getWorkspace(workspaceId).settings;
  const settings: WorkspaceSettings = { ...current, ...parsed.data };
  db.update(w).set({ settings, name: settings.businessName }).where(eq(w.id, workspaceId)).run();
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved" };
}

const BRAND_KEYS = ["headerLogo", "footerLogo", "upiQr"] as const;
type BrandKey = (typeof BRAND_KEYS)[number];

export async function uploadBranding(kind: BrandKey, form: FormData): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  if (!BRAND_KEYS.includes(kind)) return { ok: false, error: "Unknown image" };
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Choose an image" };
  try {
    const name = await saveUpload(file, kind.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
    const current = getWorkspace(workspaceId).settings;
    await removeUpload(current[kind]);
    db.update(w).set({ settings: { ...current, [kind]: name } }).where(eq(w.id, workspaceId)).run();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Image saved" };
}

export async function removeBranding(kind: BrandKey): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  if (!BRAND_KEYS.includes(kind)) return { ok: false, error: "Unknown image" };
  const current = getWorkspace(workspaceId).settings;
  await removeUpload(current[kind]);
  db.update(w).set({ settings: { ...current, [kind]: undefined } }).where(eq(w.id, workspaceId)).run();
  revalidatePath("/", "layout");
  return { ok: true, message: "Image removed" };
}

const masterSchema = z.object({
  kind: z.enum(["CATEGORY", "BANK"]),
  name: z.string().trim().min(1, "Add a name").max(40),
  tone: z.enum(TONES),
});

export async function addMaster(input: unknown): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const parsed = masterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const exists = db
    .select()
    .from(m)
    .where(and(eq(m.workspaceId, workspaceId), eq(m.kind, parsed.data.kind), eq(m.name, parsed.data.name)))
    .get();
  if (exists) return { ok: false, error: "Already in the list" };
  db.insert(m).values({ ...parsed.data, workspaceId, sortOrder: 999 }).run();
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateMasterTone(id: string, tone: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  if (!(TONES as readonly string[]).includes(tone)) return { ok: false, error: "Unknown colour" };
  db.update(m).set({ tone }).where(and(eq(m.id, id), eq(m.workspaceId, workspaceId))).run();
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Removes from the pick list only; existing entries keep their text. */
export async function deleteMaster(id: string): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  db.delete(m).where(and(eq(m.id, id), eq(m.workspaceId, workspaceId))).run();
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function changePin(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { workspaceId } = await requireSession();
  const ws = getWorkspace(workspaceId);
  const next = pinSchema.safeParse(form.get("newPin"));
  if (!next.success) return { ok: false, error: next.error.issues[0].message };
  if (form.get("confirmPin") !== next.data) return { ok: false, error: "The new PINs don't match" };
  if (ws.pinHash) {
    // Same 5-try limit as the login page, so an unlocked device can't be used to guess the PIN.
    const attempt = reserveAttempt(workspaceId);
    if (!attempt) return { ok: false, error: lockMessage(workspaceId) };
    if (!(await verify(ws.pinHash, String(form.get("currentPin") ?? "")))) {
      const locked = attempt.lockedUntil > Date.now();
      return {
        ok: false,
        error: locked ? "Too many wrong tries. Locked for 5 minutes." : `Current PIN is wrong. ${MAX_TRIES - attempt.failedAttempts} tries left.`,
      };
    }
    clearAttempts(workspaceId);
  }
  // New PIN signs out every other device; this one gets a fresh session.
  const version = ws.sessionVersion + 1;
  db.update(w)
    .set({ pinHash: await hash(next.data), sessionVersion: version })
    .where(eq(w.id, workspaceId))
    .run();
  await startSession(workspaceId, version);
  return { ok: true, message: "PIN changed. Other devices are signed out." };
}
