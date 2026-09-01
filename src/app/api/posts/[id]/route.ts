import { NextResponse } from "next/server";
import { apiError, readJson, requireApiContext } from "@/lib/timeline/http";
import {
  publishPost,
  purgePost,
  setPostDeleted,
  TimelineError,
  updatePost,
} from "@/lib/timeline/mutations";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const context = await requireApiContext();
    const { id } = await params;
    const payload = await readJson(request);
    switch (payload.action) {
      case "publish":
        await publishPost(context, id, payload);
        break;
      case "update":
        await updatePost(context, id, payload);
        break;
      case "trash":
        await setPostDeleted(context, id, true);
        break;
      case "restore":
        await setPostDeleted(context, id, false);
        break;
      default:
        throw new TimelineError("未知操作。", 400);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const context = await requireApiContext();
    const { id } = await params;
    await purgePost(context, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
