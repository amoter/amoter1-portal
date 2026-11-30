import { NextResponse, connection } from "next/server";
import { isSiteModuleKey } from "@/lib/seal/modules";
import {
  isModuleSealed,
  readSealState,
  setAllModulesSealed,
  setModuleSealed,
} from "@/lib/seal/store";
import { isVaultUnlocked } from "@/lib/seal/vault";

export async function GET() {
  await connection();
  const vaultUnlocked = await isVaultUnlocked();
  const state = readSealState();
  return NextResponse.json(
    { state, vaultUnlocked },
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

  const vaultUnlocked = await isVaultUnlocked();

  // 批量操作（全部封印 / 全部解封）
  if (typeof body.allSealed === "boolean") {
    if (!body.allSealed && !vaultUnlocked) {
      return NextResponse.json(
        { error: "请先输入口令启封内院。" },
        { status: 403 },
      );
    }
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

  // 「解封」一个已封印的模块，必须已解锁内院口令
  if (!body.sealed && isModuleSealed(body.module) && !vaultUnlocked) {
    return NextResponse.json(
      { error: "请先输入口令启封内院。" },
      { status: 403 },
    );
  }

  const state = setModuleSealed(body.module, body.sealed);
  return NextResponse.json(
    { ok: true, state },
    { headers: { "Cache-Control": "no-store" } },
  );
}
