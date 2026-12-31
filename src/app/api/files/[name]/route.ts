import { requireSession } from "@/lib/auth";
import { MIME, readUpload } from "@/lib/uploads";

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  await requireSession();
  const { name } = await params;
  const buf = await readUpload(name);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": MIME[name.split(".").pop()!] ?? "application/octet-stream",
      "Cache-Control": "private, max-age=31536000, immutable", // names are timestamped
      "X-Content-Type-Options": "nosniff",
    },
  });
}
