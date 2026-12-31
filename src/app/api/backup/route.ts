import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough, Readable } from "node:stream";
import { ZipArchive } from "archiver";
import { sqlite } from "@/db";
import { requireSession } from "@/lib/auth";
import { today } from "@/lib/dates";
import { UPLOADS_DIR } from "@/lib/uploads";

/** Zip of a consistent SQLite snapshot + uploaded logos/QR. */
export async function GET() {
  await requireSession();
  const tmp = path.join(os.tmpdir(), `bizos-backup-${Date.now()}.db`);
  await sqlite().backup(tmp); // online, consistent copy even while the app is in use

  const zip = new ZipArchive({ zlib: { level: 9 } });
  const out = new PassThrough();
  zip.pipe(out);
  zip.file(tmp, { name: "bizos.db" });
  if (fs.existsSync(UPLOADS_DIR)) zip.directory(UPLOADS_DIR, "uploads");
  zip.append(
    `Business OS backup ${today()}\n\nRestore: stop the app, put bizos.db in ./data and the uploads folder in ./uploads, then start it again.\n`,
    { name: "README.txt" },
  );
  zip.on("end", () => fs.rm(tmp, { force: true }, () => {}));
  zip.on("error", () => fs.rm(tmp, { force: true }, () => {}));
  void zip.finalize();

  return new Response(Readable.toWeb(out) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="bizos-backup-${today()}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
