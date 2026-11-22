import { NextResponse, connection } from "next/server";
import { enqueueProactiveNoteJob, enqueueReplyJob } from "@/lib/notes/agy-runner";
import { isNotesRequestUnsealed } from "@/lib/notes/seal";
import {
  createPendingAiNote,
  createUserNoteWithPendingAi,
  readBoard,
  readMemory,
} from "@/lib/notes/store";

const MAX_CONTENT_CHARS = 5000;

export async function GET() {
  await connection();
  if (!(await isNotesRequestUnsealed())) {
    return NextResponse.json({ error: "留笺已封印" }, { status: 403 });
  }
  return NextResponse.json(
    {
      notes: readBoard(),
      memory: readMemory(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  if (!(await isNotesRequestUnsealed())) {
    return NextResponse.json({ error: "留笺已封印" }, { status: 403 });
  }
  let body: { action?: unknown; content?: unknown; hint?: unknown };
  try {
    body = (await req.json()) as {
      action?: unknown;
      content?: unknown;
      hint?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  if (body?.action === "ai-compose") {
    const hint =
      typeof body.hint === "string" && body.hint.trim()
        ? body.hint.trim().slice(0, 200)
        : undefined;
    const note = createPendingAiNote();
    enqueueProactiveNoteJob(note.id, hint);
    return NextResponse.json(
      { note },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (typeof body?.content !== "string") {
    return NextResponse.json({ error: "请先写下留笺内容。" }, { status: 400 });
  }

  const trimmed = body.content.trim();
  if (!trimmed) {
    return NextResponse.json({ error: "留笺内容不能为空。" }, { status: 400 });
  }
  if (trimmed.length > MAX_CONTENT_CHARS) {
    return NextResponse.json(
      { error: `内容过长（最多 ${MAX_CONTENT_CHARS} 字）。` },
      { status: 400 },
    );
  }

  const { note, pendingReplyId } = createUserNoteWithPendingAi(trimmed);
  enqueueReplyJob(note.id, pendingReplyId);

  return NextResponse.json(
    { note },
    { headers: { "Cache-Control": "no-store" } },
  );
}
