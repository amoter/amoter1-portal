import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { SealGateScreen } from "@/components/seal-gate-screen";
import { SoundView } from "@/components/sound-view";
import { canAccessModule } from "@/lib/seal/vault";

export const metadata: Metadata = {
  title: "音乐 · amoter1.com",
  description: "环境音与网易云歌单播控。",
};

async function SoundPageContent() {
  await connection();
  const allowed = await canAccessModule("sound");
  if (!allowed) {
    return (
      <SealGateScreen ariaLabel="点击输入口令以启封音乐" footerLabel="缄封" />
    );
  }

  return <SoundView />;
}

export default function SoundPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <SoundPageContent />
    </Suspense>
  );
}
