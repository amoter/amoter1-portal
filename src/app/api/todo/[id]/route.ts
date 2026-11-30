import { NextResponse } from "next/server";
import { canAccessModule } from "@/lib/seal/vault";
import { deleteTodo, updateTodo } from "@/lib/todo/store";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await canAccessModule("todo", req))) {
    return NextResponse.json({ error: "待办已封印" }, { status: 403 });
  }
  const { id } = await params;

  let body: {
    title?: unknown;
    note?: unknown;
    url?: unknown;
    linkLabel?: unknown;
    done?: unknown;
  };
  try {
    body = (await req.json()) as {
      title?: unknown;
      note?: unknown;
      url?: unknown;
      linkLabel?: unknown;
      done?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  const updated = updateTodo(id, {
    title: typeof body.title === "string" ? body.title : undefined,
    note:
      body.note === null
        ? null
        : typeof body.note === "string"
          ? body.note
          : undefined,
    url:
      body.url === null
        ? null
        : typeof body.url === "string"
          ? body.url
          : undefined,
    linkLabel:
      body.linkLabel === null
        ? null
        : typeof body.linkLabel === "string"
          ? body.linkLabel
          : undefined,
    done: typeof body.done === "boolean" ? body.done : undefined,
  });

  if (!updated) {
    return NextResponse.json({ error: "未找到这条待办。" }, { status: 404 });
  }

  return NextResponse.json(
    { todo: updated },
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await canAccessModule("todo", req))) {
    return NextResponse.json({ error: "待办已封印" }, { status: 403 });
  }
  const { id } = await params;
  const ok = deleteTodo(id);
  if (!ok) {
    return NextResponse.json({ error: "未找到这条待办。" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
