import { NextResponse, connection } from "next/server";
import { canAccessModule } from "@/lib/seal/vault";
import { createTodo, readTodos } from "@/lib/todo/store";

export async function GET(req: Request) {
  await connection();
  if (!(await canAccessModule("todo", req))) {
    return NextResponse.json({ error: "待办已封印" }, { status: 403 });
  }
  return NextResponse.json(
    { todos: readTodos() },
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}

export async function POST(req: Request) {
  if (!(await canAccessModule("todo", req))) {
    return NextResponse.json({ error: "待办已封印" }, { status: 403 });
  }

  let body: {
    title?: unknown;
    note?: unknown;
    url?: unknown;
    linkLabel?: unknown;
  };
  try {
    body = (await req.json()) as {
      title?: unknown;
      note?: unknown;
      url?: unknown;
      linkLabel?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  if (typeof body.title !== "string" || !body.title.trim()) {
    return NextResponse.json({ error: "请输入待办内容。" }, { status: 400 });
  }

  const todo = createTodo({
    title: body.title,
    note: typeof body.note === "string" ? body.note : undefined,
    url: typeof body.url === "string" ? body.url : undefined,
    linkLabel: typeof body.linkLabel === "string" ? body.linkLabel : undefined,
  });

  if (!todo) {
    return NextResponse.json({ error: "创建待办失败。" }, { status: 400 });
  }

  return NextResponse.json(
    { todo },
    {
      status: 201,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}
