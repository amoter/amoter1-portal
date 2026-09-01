import { NextResponse } from "next/server";
import { apiError, readJson, requireApiContext } from "@/lib/timeline/http";
import {
  publishReply,
  purgeReply,
  setReplyDeleted,
  TimelineError,
  updateReply,
} from "@/lib/timeline/mutations";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const context = await requireApiContext();
    const { id } = await params;
    const payload = await readJson(request);
    switch (payload.action) {
      case "publish":
        await publishReply(context, id, payload);
        break;
      case "update":
        await updateReply(context, id, payload);
        break;
      case "trash":
        await setReplyDeleted(context, id, true);
        break;
      case "restore":
        await setReplyDeleted(context, id, false);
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
    await purgeReply(context, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
