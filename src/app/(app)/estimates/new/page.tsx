import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/ui/display";
import { NewDocument } from "@/components/document-builder/views";

export const metadata: Metadata = { title: "New Estimate" };

async function Content({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <NewDocument docType="ESTIMATE" fromId={from} />;
}

export default function Page(props: { searchParams: Promise<{ from?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
