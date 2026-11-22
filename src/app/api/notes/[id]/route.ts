import { NextResponse } from "next/server";
import { enqueueProactiveNoteJob, enqueueReplyJob } from "@/lib/notes/agy-runner";
import { isNotesRequestUnsealed } from "@/lib/notes/seal";
import {
  addUserReplyWithPendingAi,
  deleteNote,
  readBoard,
  resetPendingForRetry,
} from "@/lib/notes/store";

const MAX_CONTENT_CHARS = 5000;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isNotesRequestUnsealed())) {
    return NextResponse.json({ error: "留笺已封印" }, { status: 403 });
  }
  const { id } = await params;

  let body: { action?: unknown; content?: unknown; replyId?: unknown };
  try {
    body = (await req.json()) as {
      action?: unknown;
      content?: unknown;
      replyId?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  if (body?.action === "retry") {
    const replyId =
      typeof body.replyId === "string" && body.replyId.trim()
        ? body.replyId.trim()
        : undefined;
    const result = resetPendingForRetry(id, replyId);
    if (!result) {
      return NextResponse.json({ error: "未找到对应的留笺或接话。" }, { status: 404 });
    }

    if (result.kind === "note") {
      enqueueProactiveNoteJob(id);
    } else {
      enqueueReplyJob(id, result.replyId);
    }

    return NextResponse.json(
      { notes: readBoard() },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (typeof body?.content !== "string") {
    return NextResponse.json({ error: "请先输入接话内容。" }, { status: 400 });
  }

  const trimmed = body.content.trim();
  if (!trimmed) {
    return NextResponse.json({ error: "接话内容不能为空。" }, { status: 400 });
  }
  if (trimmed.length > MAX_CONTENT_CHARS) {
    return NextResponse.json(
      { error: `内容过长（最多 ${MAX_CONTENT_CHARS} 字）。` },
      { status: 400 },
    );
  }

  const created = addUserReplyWithPendingAi(id, trimmed);
  if (!created) {
    return NextResponse.json({ error: "未找到这条留笺。" }, { status: 404 });
  }

  enqueueReplyJob(id, created.pendingReplyId);

  return NextResponse.json(
    { note: created.note },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isNotesRequestUnsealed())) {
    return NextResponse.json({ error: "留笺已封印" }, { status: 403 });
  }
  const { id } = await params;
  const ok = deleteNote(id);
  if (!ok) {
    return NextResponse.json({ error: "未找到这条留笺。" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
