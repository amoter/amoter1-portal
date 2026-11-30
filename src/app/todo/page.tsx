import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { SealGateScreen } from "@/components/seal-gate-screen";
import { TodoView } from "@/components/todo-view";
import { canAccessModule } from "@/lib/seal/vault";
import { readTodos } from "@/lib/todo/store";

export const metadata: Metadata = {
  title: "待办 · amoter1.com",
  description: "日常随手记与聊天挖坑清单。",
};

async function TodoPageContent() {
  await connection();
  const allowed = await canAccessModule("todo");
  if (!allowed) {
    return (
      <SealGateScreen ariaLabel="点击输入口令以启封待办" footerLabel="缄封" />
    );
  }

  const todos = readTodos();
  return <TodoView initialTodos={todos} />;
}

export default function TodoPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <TodoPageContent />
    </Suspense>
  );
}
