import { NextResponse, connection } from "next/server";
import { deleteKbDoc, readKbDoc, updateKbDoc } from "@/lib/kb/store";
import type { KbSource } from "@/lib/kb/types";
import { canAccessModule } from "@/lib/seal/vault";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  await connection();
  if (!(await canAccessModule("kb", req))) {
    return NextResponse.json({ error: "藏书已封印" }, { status: 403 });
  }
  const { slug } = await params;
  const doc = readKbDoc(slug);
  if (!doc) {
    return NextResponse.json({ error: "未找到这篇藏书。" }, { status: 404 });
  }
  return NextResponse.json(
    { doc },
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  if (!(await canAccessModule("kb", req))) {
    return NextResponse.json({ error: "藏书已封印" }, { status: 403 });
  }
  const { slug } = await params;

  let body: {
    title?: unknown;
    category?: unknown;
    source?: unknown;
    summary?: unknown;
    body?: unknown;
    tags?: unknown;
    externalUrl?: unknown;
    conversationId?: unknown;
    conversationTitle?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }

  const source: KbSource | undefined =
    body.source === "agy" || body.source === "gemini" || body.source === "manual"
      ? body.source
      : undefined;

  const updated = updateKbDoc(slug, {
    title: typeof body.title === "string" ? body.title : undefined,
    category: typeof body.category === "string" ? body.category : undefined,
    source,
    summary: typeof body.summary === "string" ? body.summary : undefined,
    body: typeof body.body === "string" ? body.body : undefined,
    tags:
      Array.isArray(body.tags) || typeof body.tags === "string"
        ? (body.tags as string[] | string)
        : undefined,
    externalUrl:
      body.externalUrl === null
        ? null
        : typeof body.externalUrl === "string"
          ? body.externalUrl
          : undefined,
    conversationId:
      body.conversationId === null
        ? null
        : typeof body.conversationId === "string"
          ? body.conversationId
          : undefined,
    conversationTitle:
      body.conversationTitle === null
        ? null
        : typeof body.conversationTitle === "string"
          ? body.conversationTitle
          : undefined,
  });

  if (!updated) {
    return NextResponse.json({ error: "未找到这篇藏书。" }, { status: 404 });
  }

  return NextResponse.json(
    { doc: updated },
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
  { params }: { params: Promise<{ slug: string }> },
) {
  if (!(await canAccessModule("kb", req))) {
    return NextResponse.json({ error: "藏书已封印" }, { status: 403 });
  }
  const { slug } = await params;
  const ok = deleteKbDoc(slug);
  if (!ok) {
    return NextResponse.json({ error: "未找到这篇藏书。" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
