import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { KbListView } from "@/components/kb-list-view";
import { SealGateScreen } from "@/components/seal-gate-screen";
import { readKbIndex } from "@/lib/kb/store";
import { canAccessModule } from "@/lib/seal/vault";

export const metadata: Metadata = {
  title: "知识库 · amoter1.com",
  description: "个人分类知识库，整理简介与直达链接。",
};

async function KbPageContent() {
  await connection();
  const allowed = await canAccessModule("kb");
  if (!allowed) {
    return (
      <SealGateScreen ariaLabel="点击输入口令以启封知识库" footerLabel="缄封" />
    );
  }

  const docs = readKbIndex();
  return <KbListView initialDocs={docs} />;
}

export default function KbPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <KbPageContent />
    </Suspense>
  );
}
