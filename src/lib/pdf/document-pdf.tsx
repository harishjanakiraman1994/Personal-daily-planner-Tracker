import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { PdfData } from "@/lib/pdf-data";

const FONT_DIR = path.join(process.cwd(), "src", "assets", "fonts");
let registered = false;
function registerFonts() {
  if (registered) return;
  // Noto Sans has the ₹ glyph (the built-in Helvetica does not).
  Font.register({
    family: "Noto",
    fonts: [
      { src: path.join(FONT_DIR, "NotoSans-Regular.ttf") },
      { src: path.join(FONT_DIR, "NotoSans-Bold.ttf"), fontWeight: "bold" },
    ],
  });
  Font.registerHyphenationCallback((w) => [w]);
  registered = true;
}

const INDIGO = "#4F46E5";
const MUTED = "#475569";
const BORDER = "#E2E8F0";

const s = StyleSheet.create({
  page: { fontFamily: "Noto", fontSize: 9.5, color: "#0F172A", padding: 36, paddingBottom: 60 },
  row: { flexDirection: "row" },
  between: { flexDirection: "row", justifyContent: "space-between" },
  h1: { fontSize: 18, fontWeight: "bold", color: INDIGO, letterSpacing: 1 },
  biz: { fontSize: 14, fontWeight: "bold" },
  muted: { color: MUTED },
  label: { color: MUTED, fontSize: 8, marginBottom: 2, textTransform: "uppercase", letterSpacing: 0.5 },
  box: { borderWidth: 1, borderColor: BORDER, borderRadius: 4, padding: 10 },
  th: { backgroundColor: "#F1F5F9", fontWeight: "bold", paddingVertical: 6, paddingHorizontal: 6, fontSize: 8.5 },
  td: { paddingVertical: 6, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: BORDER },
  num: { textAlign: "right" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  footer: { position: "absolute", left: 36, right: 36, bottom: 24, fontSize: 8, color: MUTED, textAlign: "center" },
});

const col = { n: "6%", desc: "50%", qty: "10%", rate: "17%", amt: "17%" };

type Images = { header?: string; footer?: string; qr?: string };

export function DocumentPdf({ data, images }: { data: PdfData; images: Images }) {
  registerFonts();
  const b = data.business;
  return (
    <Document title={`${data.title} ${data.number}`} author={b.name}>
      <Page size="A4" style={s.page}>
        {/* Header */}
        <View style={[s.between, { marginBottom: 18, alignItems: "flex-start" }]}>
          <View style={{ width: "60%" }}>
            {images.header ? (
              <Image src={images.header} style={{ maxHeight: 56, maxWidth: 200, objectFit: "contain", marginBottom: 6 }} />
            ) : null}
            <Text style={s.biz}>{b.name}</Text>
            {b.tagline ? <Text style={s.muted}>{b.tagline}</Text> : null}
            {b.address ? <Text style={[s.muted, { marginTop: 2 }]}>{b.address}</Text> : null}
            <Text style={s.muted}>{[b.phone, b.email].filter(Boolean).join("  ·  ")}</Text>
            {b.gstin ? <Text style={s.muted}>GSTIN: {b.gstin}</Text> : null}
            {b.pan ? <Text style={s.muted}>PAN: {b.pan}</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.h1}>{data.title}</Text>
            <Text style={{ marginTop: 6 }}># {data.number}</Text>
            <Text style={s.muted}>Date: {data.date}</Text>
          </View>
        </View>

        {/* Bill to */}
        <View style={[s.box, { marginBottom: 14 }]}>
          <Text style={s.label}>Bill to</Text>
          <Text style={{ fontWeight: "bold", fontSize: 11 }}>{data.client.name}</Text>
          {data.client.address ? <Text style={s.muted}>{data.client.address}</Text> : null}
          {data.client.phone ? <Text style={s.muted}>Phone: {data.client.phone}</Text> : null}
          {data.client.gstin ? <Text style={s.muted}>GSTIN: {data.client.gstin}</Text> : null}
        </View>

        {/* Items */}
        <View style={s.row} fixed>
          <Text style={[s.th, { width: col.n }]}>#</Text>
          <Text style={[s.th, { width: col.desc }]}>Item</Text>
          <Text style={[s.th, s.num, { width: col.qty }]}>Qty</Text>
          <Text style={[s.th, s.num, { width: col.rate }]}>Rate</Text>
          <Text style={[s.th, s.num, { width: col.amt }]}>Amount</Text>
        </View>
        {data.items.map((i) => (
          <View key={i.n} style={s.row} wrap={false}>
            <Text style={[s.td, { width: col.n }]}>{i.n}</Text>
            <Text style={[s.td, { width: col.desc }]}>{i.description}</Text>
            <Text style={[s.td, s.num, { width: col.qty }]}>{i.qty}</Text>
            <Text style={[s.td, s.num, { width: col.rate }]}>{i.rate}</Text>
            <Text style={[s.td, s.num, { width: col.amt }]}>{i.amount}</Text>
          </View>
        ))}

        {/* Totals + payment */}
        <View style={[s.between, { marginTop: 12, alignItems: "flex-start" }]} wrap={false}>
          <View style={{ width: "52%" }}>
            {data.bankDetails ? (
              <View style={{ marginBottom: 8 }}>
                <Text style={s.label}>Bank details</Text>
                <Text>{data.bankDetails}</Text>
              </View>
            ) : null}
            {images.qr ? (
              <View style={[s.row, { alignItems: "center" }]}>
                <Image src={images.qr} style={{ width: 84, height: 84 }} />
                <View style={{ marginLeft: 8 }}>
                  <Text style={{ fontWeight: "bold" }}>Scan to pay (UPI)</Text>
                  {data.upiId ? <Text style={s.muted}>{data.upiId}</Text> : null}
                </View>
              </View>
            ) : null}
          </View>
          <View style={{ width: "40%" }}>
            <View style={[s.totalRow, { borderTopWidth: 1.5, borderTopColor: "#0F172A", paddingTop: 6 }]}>
              <Text style={{ fontWeight: "bold", fontSize: 11 }}>Total</Text>
              <Text style={{ fontWeight: "bold", fontSize: 11 }}>{data.total}</Text>
            </View>
            {data.paid ? (
              <>
                <View style={s.totalRow}>
                  <Text style={s.muted}>Paid</Text>
                  <Text>{data.paid}</Text>
                </View>
                <View style={s.totalRow}>
                  <Text style={{ fontWeight: "bold" }}>Balance due</Text>
                  <Text style={{ fontWeight: "bold" }}>{data.balance}</Text>
                </View>
              </>
            ) : null}
          </View>
        </View>

        {data.notes ? (
          <View style={{ marginTop: 14 }} wrap={false}>
            <Text style={s.label}>Notes</Text>
            <Text>{data.notes}</Text>
          </View>
        ) : null}
        {data.terms ? (
          <View style={{ marginTop: 10 }} wrap={false}>
            <Text style={s.label}>Terms & conditions</Text>
            <Text style={s.muted}>{data.terms}</Text>
          </View>
        ) : null}

        <View style={{ marginTop: 24, alignItems: "flex-end" }} wrap={false}>
          {images.footer ? <Image src={images.footer} style={{ maxHeight: 60, maxWidth: 160, objectFit: "contain" }} /> : null}
          <Text style={[s.muted, { marginTop: 4 }]}>For {b.name}</Text>
          <Text style={s.muted}>Authorised signatory</Text>
        </View>

        <Text
          style={s.footer}
          fixed
          render={({ pageNumber, totalPages }) => `${data.number}  ·  Page ${pageNumber} of ${totalPages}`}
        />
      </Page>
    </Document>
  );
}
