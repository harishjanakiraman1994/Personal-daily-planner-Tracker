import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Business OS",
    short_name: "BizOS",
    description: "Ledger, invoices, estimates and habits: fast daily entry.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0F1115",
    theme_color: "#4F46E5",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the home-screen icon for one-tap jumps.
    shortcuts: [
      { name: "Add expense", short_name: "Add", url: "/transactions?add=1", icons: [{ src: "/icons/192", sizes: "192x192" }] },
      { name: "New invoice", short_name: "Invoice", url: "/invoices/new", icons: [{ src: "/icons/192", sizes: "192x192" }] },
      { name: "Habits", short_name: "Habits", url: "/habits", icons: [{ src: "/icons/192", sizes: "192x192" }] },
    ],
  };
}
