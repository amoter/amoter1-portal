import { NextResponse } from "next/server";
import { isNotesRequestUnsealed } from "@/lib/notes/seal";
import { writeMemory } from "@/lib/notes/store";

export async function PUT(req: Request) {
  if (!(await isNotesRequestUnsealed())) {
    return NextResponse.json({ error: "留笺已封印" }, { status: 403 });
  }
  let body: { memory?: unknown };
  try {
    body = (await req.json()) as { memory?: unknown };
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  if (typeof body?.memory !== "string") {
    return NextResponse.json({ error: "记忆内容格式不正确。" }, { status: 400 });
  }

  const saved = writeMemory(body.memory);
  return NextResponse.json(
    { memory: saved },
    { headers: { "Cache-Control": "no-store" } },
  );
}
