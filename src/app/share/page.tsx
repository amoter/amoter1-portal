import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ShareView } from "@/components/share-view";
import { canAccessModule } from "@/lib/seal/vault";

export const metadata: Metadata = {
  title: "收录分享 · amoter1.com",
  description: "快速保存分享内容到知识库或待办。",
};

function pickParam(val: string | string[] | undefined): string {
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return "";
}

async function SharePageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [sp, kbAllowed, todoAllowed] = await Promise.all([
    searchParams,
    canAccessModule("kb"),
    canAccessModule("todo"),
  ]);

  return (
    <ShareView
      initialTitle={pickParam(sp.title)}
      initialText={pickParam(sp.text)}
      initialUrl={pickParam(sp.url)}
      kbAllowed={kbAllowed}
      todoAllowed={todoAllowed}
    />
  );
}

export default function SharePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <SharePageContent searchParams={searchParams} />
    </Suspense>
  );
}
