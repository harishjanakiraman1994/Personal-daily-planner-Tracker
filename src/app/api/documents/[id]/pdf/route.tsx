import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { requireSession } from "@/lib/auth";
import { getDocument } from "@/lib/data/documents";
import { getWorkspace } from "@/lib/data/workspace";
import { DocumentPdf } from "@/lib/pdf/document-pdf";
import { toPdfData } from "@/lib/pdf-data";
import { MIME, readUpload } from "@/lib/uploads";

async function dataUri(name: string | undefined) {
  const buf = await readUpload(name);
  if (!buf || !name) return undefined;
  const ext = name.split(".").pop()!;
  return `data:${MIME[ext]};base64,${buf.toString("base64")}`;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { workspaceId } = await requireSession();
  const { id } = await params;
  const full = getDocument(workspaceId, id);
  if (!full) return new Response("Not found", { status: 404 });
  const settings = getWorkspace(workspaceId).settings;
  const data = toPdfData(full.doc, full.items, settings);

  // UPI QR: generated with the exact balance if a UPI ID is set, else the uploaded QR image.
  let qr: string | undefined;
  if (data.upiId && data.balancePaise > 0) {
    const upi = `upi://pay?pa=${encodeURIComponent(data.upiId)}&pn=${encodeURIComponent(
      settings.businessName,
    )}&am=${(data.balancePaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(data.number)}`;
    qr = await QRCode.toDataURL(upi, { margin: 1, width: 300 });
  } else if (full.doc.docType === "INVOICE" && data.balancePaise > 0) {
    qr = await dataUri(settings.upiQr);
  }

  const buffer = await renderToBuffer(
    <DocumentPdf
      data={data}
      images={{ header: await dataUri(settings.headerLogo), footer: await dataUri(settings.footerLogo), qr }}
    />,
  );
  const download = new URL(req.url).searchParams.has("download");
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${data.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
