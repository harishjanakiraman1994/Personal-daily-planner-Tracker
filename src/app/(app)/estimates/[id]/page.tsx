import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/ui/display";
import { DocumentDetail } from "@/components/document-builder/views";

export const metadata: Metadata = { title: "Estimate" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DocumentDetail docType="ESTIMATE" id={id} />;
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
