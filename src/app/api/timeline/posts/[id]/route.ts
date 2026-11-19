import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { deletePost, createReply } from "@/lib/timeline/store";
import { isTimelineRequestUnsealed } from "@/lib/timeline/seal";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isTimelineRequestUnsealed())) {
    return NextResponse.json({ error: "动态已封印" }, { status: 403 });
  }
  const { id } = await params;
  const ok = await deletePost(id);
  if (!ok) {
    return NextResponse.json({ error: "删除失败" }, { status: 400 });
  }
  revalidateTag("timeline-posts", "max");
  return NextResponse.json({ success: true });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isTimelineRequestUnsealed())) {
    return NextResponse.json({ error: "动态已封印" }, { status: 403 });
  }
  const { id } = await params;
  try {
    const { content } = await req.json();
    const reply = await createReply(id, content);
    if (!reply) {
      return NextResponse.json({ error: "回复失败或内容为空" }, { status: 400 });
    }
    revalidateTag("timeline-posts", "max");
    return NextResponse.json(reply);
  } catch {
    return NextResponse.json({ error: "服务器异常" }, { status: 500 });
  }
}
