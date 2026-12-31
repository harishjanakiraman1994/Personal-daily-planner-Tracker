import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/ui/display";
import { DocumentList } from "@/components/document-builder/views";

export const metadata: Metadata = { title: "Estimates" };

async function Content({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <DocumentList docType="ESTIMATE" status={status} />;
}

export default function Page(props: { searchParams: Promise<{ status?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
