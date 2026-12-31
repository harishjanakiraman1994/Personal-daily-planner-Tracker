import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export function getWorkspace(workspaceId: string) {
  const ws = db.select().from(schema.workspaces).where(eq(schema.workspaces.id, workspaceId)).get();
  if (!ws) throw new Error("Workspace not found");
  return ws;
}

/** The single home-server workspace (first one). */
export function getDefaultWorkspace() {
  return db.select().from(schema.workspaces).orderBy(asc(schema.workspaces.createdAt)).limit(1).get()!;
}

export function getMasters(workspaceId: string) {
  const rows = db
    .select()
    .from(schema.masters)
    .where(eq(schema.masters.workspaceId, workspaceId))
    .orderBy(asc(schema.masters.sortOrder), asc(schema.masters.name))
    .all();
  return {
    categories: rows.filter((r) => r.kind === "CATEGORY"),
    banks: rows.filter((r) => r.kind === "BANK"),
  };
}
export type Masters = ReturnType<typeof getMasters>;

export function toneMap(masters: Masters): Record<string, string> {
  const m: Record<string, string> = {};
  for (const r of [...masters.categories, ...masters.banks]) m[`${r.kind}:${r.name}`] = r.tone;
  return m;
}

export function getClients(workspaceId: string) {
  return db
    .select()
    .from(schema.clients)
    .where(eq(schema.clients.workspaceId, workspaceId))
    .orderBy(asc(schema.clients.name))
    .all();
}

export function findMaster(workspaceId: string, kind: "CATEGORY" | "BANK", name: string) {
  return db
    .select()
    .from(schema.masters)
    .where(
      and(
        eq(schema.masters.workspaceId, workspaceId),
        eq(schema.masters.kind, kind),
        eq(schema.masters.name, name),
      ),
    )
    .get();
}
