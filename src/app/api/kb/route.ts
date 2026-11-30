import { NextResponse, connection } from "next/server";
import {
  createKbDoc,
  listKbCategories,
  readKbIndex,
  searchKbIndex,
} from "@/lib/kb/store";
import type { KbSource } from "@/lib/kb/types";
import { canAccessModule } from "@/lib/seal/vault";

export async function GET(req: Request) {
  await connection();
  if (!(await canAccessModule("kb", req))) {
    return NextResponse.json({ error: "藏书已封印" }, { status: 403 });
  }

  const url = new URL(req.url);
  const q = url.searchParams.get("q") || undefined;
  const category = url.searchParams.get("category") || undefined;

  const allDocs = readKbIndex();
  const docs = q || category ? searchKbIndex({ q, category }) : allDocs;
  const categories = listKbCategories(allDocs);

  return NextResponse.json(
    { docs, categories },
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}

export async function POST(req: Request) {
  if (!(await canAccessModule("kb", req))) {
    return NextResponse.json({ error: "藏书已封印" }, { status: 403 });
  }

  let body: {
    title?: unknown;
    slug?: unknown;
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

  if (typeof body.title !== "string" || !body.title.trim()) {
    return NextResponse.json({ error: "请填写标题。" }, { status: 400 });
  }

  const source: KbSource | undefined =
    body.source === "agy" || body.source === "gemini" || body.source === "manual"
      ? body.source
      : undefined;

  const doc = createKbDoc({
    title: body.title,
    slug: typeof body.slug === "string" ? body.slug : undefined,
    category: typeof body.category === "string" ? body.category : undefined,
    source,
    summary: typeof body.summary === "string" ? body.summary : undefined,
    body: typeof body.body === "string" ? body.body : undefined,
    tags:
      Array.isArray(body.tags) || typeof body.tags === "string"
        ? (body.tags as string[] | string)
        : undefined,
    externalUrl:
      typeof body.externalUrl === "string" ? body.externalUrl : undefined,
    conversationId:
      typeof body.conversationId === "string" ? body.conversationId : undefined,
    conversationTitle:
      typeof body.conversationTitle === "string"
        ? body.conversationTitle
        : undefined,
  });

  if (!doc) {
    return NextResponse.json({ error: "收录失败。" }, { status: 400 });
  }

  const docPath = `/kb/${doc.slug}`;
  return NextResponse.json(
    {
      doc,
      path: docPath,
      url: `https://amoter1.com${docPath}`,
    },
    {
      status: 201,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}
