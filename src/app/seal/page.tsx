import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { SealVaultView } from "@/components/seal-vault-view";
import { readSealState } from "@/lib/seal/store";

export const metadata: Metadata = {
  title: "封印管理 · amoter1.com",
  description: "管理全站各功能封印与解封。",
};

async function SealPageContent() {
  await connection();
  const sealState = readSealState();

  return <SealVaultView initialState={sealState} />;
}

export default function SealPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-(--bg-paper)" />}>
      <SealPageContent />
    </Suspense>
  );
}
