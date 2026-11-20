import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { NotesView } from "@/components/notes-view";
import { readBoard, readMemory } from "@/lib/notes/store";

export const metadata: Metadata = {
  title: "留笺 · amoter1.com",
  description: "一方安静的留笺板，与驻站助手慢慢商量与记录。",
};

async function NotesContent() {
  await connection();
  const notes = readBoard();
  const memory = readMemory();
  return <NotesView initialNotes={notes} initialMemory={memory} />;
}

export default function NotesPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <NotesContent />
    </Suspense>
  );
}
