import "server-only";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";

export type DB = BetterSQLite3Database<typeof schema>;

export const DATABASE_PATH = path.resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH ?? "./data/bizos.db");

const g = globalThis as unknown as { __bizosDb?: { db: DB; sqlite: Database.Database } };

function open() {
  fs.mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });
  const sqlite = new Database(DATABASE_PATH);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  const db = drizzle(sqlite, { schema });
  migrate(db, {
    migrationsFolder: process.env.MIGRATIONS_DIR ?? path.join(process.cwd(), "drizzle"),
  });
  seedIfEmpty(db);
  return { db, sqlite };
}

/** One connection per process (survives dev hot reloads). */
function conn() {
  if (!g.__bizosDb) g.__bizosDb = open();
  return g.__bizosDb;
}

export const db: DB = new Proxy({} as DB, {
  get: (_t, prop) => Reflect.get(conn().db, prop),
});

export function sqlite() {
  return conn().sqlite;
}

export { schema };
