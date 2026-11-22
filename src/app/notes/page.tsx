import type { Metadata } from "next";
import { NotesSealGate } from "@/components/notes-seal-gate";

export const metadata: Metadata = {
  title: "留笺 · amoter1.com",
  description: "一方安静的留笺板，与驻站助手慢慢商量与记录。",
};

export default function NotesPage() {
  return <NotesSealGate />;
}
