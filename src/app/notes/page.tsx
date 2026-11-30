import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { NotesView } from "@/components/notes-view";
import { SealGateScreen } from "@/components/seal-gate-screen";
import { readBoard, readMemory } from "@/lib/notes/store";
import { canAccessModule } from "@/lib/seal/vault";

export const metadata: Metadata = {
  title: "留言 · amoter1.com",
  description: "驻站助手留言板与长期记忆。",
};

async function NotesPageContent() {
  await connection();
  const allowed = await canAccessModule("notes");
  if (!allowed) {
    return (
      <SealGateScreen ariaLabel="点击输入口令以启封留言" footerLabel="缄封" />
    );
  }

  const notes = readBoard();
  const memory = readMemory();

  return <NotesView initialNotes={notes} initialMemory={memory} />;
}

export default function NotesPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <NotesPageContent />
    </Suspense>
  );
}
