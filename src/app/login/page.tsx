import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { getDefaultWorkspace } from "@/lib/data/workspace";
import { PinForm } from "./pin-form";

export const metadata: Metadata = { title: "Unlock" };

async function LoginContent({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await connection();
  const ws = getDefaultWorkspace();
  const { next } = await searchParams;
  return <PinForm setup={!ws.pinHash} next={next ?? "/"} businessName={ws.settings.businessName} />;
}

export default function LoginPage(props: { searchParams: Promise<{ next?: string }> }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <Suspense fallback={<div className="h-80 w-full max-w-sm animate-pulse rounded-2xl bg-muted" />}>
        <LoginContent {...props} />
      </Suspense>
    </main>
  );
}
