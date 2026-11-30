import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { SealGateScreen } from "@/components/seal-gate-screen";
import { TimelineView } from "@/components/timeline-view";
import { canAccessModule } from "@/lib/seal/vault";
import { getPosts } from "@/lib/timeline/store";

export const metadata: Metadata = {
  title: "动态 · amoter1.com",
  description: "雪泥鸿爪，记些不必记住、但想留下的东西。",
};

async function TimelinePageContent() {
  await connection();
  const allowed = await canAccessModule("timeline");
  if (!allowed) {
    return (
      <SealGateScreen ariaLabel="点击输入口令以启封动态" footerLabel="缄封" />
    );
  }

  const posts = await getPosts();
  return <TimelineView initialPosts={posts} />;
}

export default function TimelinePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <TimelinePageContent />
    </Suspense>
  );
}
