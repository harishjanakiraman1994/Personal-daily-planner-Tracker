import type { Metadata } from "next";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <WifiOff className="size-10 text-muted-foreground" aria-hidden />
        <h1 className="text-lg font-semibold">Can&apos;t reach your server</h1>
        <p className="max-w-xs text-sm text-muted-foreground">
          Check your internet connection or that the home server is on, then pull down to retry.
        </p>
        {/* Plain <a> on purpose: retrying must be a full page load, not a client navigation. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="mt-2 inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
          Try again
        </a>
      </div>
    </main>
  );
}
