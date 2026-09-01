import { NextResponse } from "next/server";
import { apiError, requireApiContext } from "@/lib/timeline/http";
import { createReplyDraft } from "@/lib/timeline/mutations";
import { getPostDetail, getRepliesPage } from "@/lib/timeline/server";

type Params = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: Params) {
  try {
    const context = await requireApiContext();
    const { id } = await params;
    const post = await getPostDetail(context, id);
    if (!post) return NextResponse.json({ error: "帖子不存在。" }, { status: 404 });
    const url = new URL(request.url);
    const page = await getRepliesPage(context, id, url.searchParams.get("cursor"));
    return NextResponse.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(_request: Request, { params }: Params) {
  try {
    const context = await requireApiContext();
    const { id } = await params;
    const replyId = await createReplyDraft(context, id);
    return NextResponse.json({ id: replyId }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
