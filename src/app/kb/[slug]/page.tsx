import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { KbDetailView } from "@/components/kb-detail-view";
import { SealGateScreen } from "@/components/seal-gate-screen";
import { readKbDoc } from "@/lib/kb/store";
import { canAccessModule } from "@/lib/seal/vault";

export const metadata: Metadata = {
  title: "知识库正文 · amoter1.com",
};

async function KbDocContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const allowed = await canAccessModule("kb");
  if (!allowed) {
    return (
      <SealGateScreen ariaLabel="点击输入口令以启封知识库" footerLabel="缄封" />
    );
  }

  const { slug } = await params;
  const doc = readKbDoc(slug);
  if (!doc) {
    notFound();
  }

  return <KbDetailView initialDoc={doc} />;
}

export default function KbDocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <KbDocContent params={params} />
    </Suspense>
  );
}
