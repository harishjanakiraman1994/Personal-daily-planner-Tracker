import { ImageResponse } from "next/og";

const SIZES: Record<string, { px: number; pad: number }> = {
  "192": { px: 192, pad: 0 },
  "512": { px: 512, pad: 0 },
  maskable: { px: 512, pad: 0.2 }, // safe zone for Android adaptive icons
  apple: { px: 180, pad: 0 },
};

export function generateStaticParams() {
  return Object.keys(SIZES).map((size) => ({ size }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const s = SIZES[size] ?? SIZES["192"];
  const inner = s.px * (1 - s.pad * 2);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#4F46E5" }}>
        <div
          style={{
            width: inner,
            height: inner,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontSize: inner * 0.62,
            fontWeight: 800,
            fontFamily: "sans-serif",
          }}
        >
          B
        </div>
      </div>
    ),
    { width: s.px, height: s.px },
  );
}
