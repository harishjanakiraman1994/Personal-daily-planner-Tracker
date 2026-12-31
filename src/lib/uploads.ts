import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

export const UPLOADS_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOADS_DIR ?? "./uploads");

const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
export const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const MAX_BYTES = 2 * 1024 * 1024;

/** Saves an uploaded image, returns its file name. */
export async function saveUpload(file: File, kind: string): Promise<string> {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Use a PNG, JPG or WebP image");
  if (file.size > MAX_BYTES) throw new Error("Image must be under 2 MB");
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const name = `${kind}-${Date.now()}.${ext}`;
  await fs.writeFile(path.join(UPLOADS_DIR, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

/** Resolves a stored name safely inside the uploads dir (no path traversal). */
export function uploadPath(name: string): string | null {
  if (!/^[a-z-]+-\d+\.(png|jpg|webp)$/.test(name)) return null;
  return path.join(/*turbopackIgnore: true*/ UPLOADS_DIR, name);
}

export async function readUpload(name: string | undefined): Promise<Buffer | null> {
  if (!name) return null;
  const p = uploadPath(name);
  if (!p) return null;
  try {
    return await fs.readFile(/*turbopackIgnore: true*/ p);
  } catch {
    return null;
  }
}

export async function removeUpload(name: string | undefined) {
  const p = name ? uploadPath(name) : null;
  if (p) await fs.rm(p, { force: true });
}
