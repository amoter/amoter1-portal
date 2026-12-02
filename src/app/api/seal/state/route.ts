import { NextResponse, connection } from "next/server";
import { isSiteModuleKey } from "@/lib/seal/modules";
import {
  readSealState,
  setAllModulesSealed,
  setModuleSealed,
} from "@/lib/seal/store";

export async function GET() {
  await connection();
  const state = readSealState();
  return NextResponse.json(
    { state, vaultUnlocked: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  let body: {
    module?: unknown;
    sealed?: unknown;
    allSealed?: unknown;
  };
  try {
    body = (await req.json()) as {
      module?: unknown;
      sealed?: unknown;
      allSealed?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  // 批量操作（全部封印 / 全部解封）
  if (typeof body.allSealed === "boolean") {
    const state = setAllModulesSealed(body.allSealed);
    return NextResponse.json(
      { ok: true, state },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // 单个模块操作
  if (!isSiteModuleKey(body.module) || typeof body.sealed !== "boolean") {
    return NextResponse.json({ error: "参数不正确。" }, { status: 400 });
  }

  const state = setModuleSealed(body.module, body.sealed);
  return NextResponse.json(
    { ok: true, state },
    { headers: { "Cache-Control": "no-store" } },
  );
}
