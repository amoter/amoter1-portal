import { NextResponse } from "next/server";
import { getPortalContext } from "./server";
import { TimelineError } from "./mutations";

export async function requireApiContext() {
  const context = await getPortalContext();
  if (!context) throw new TimelineError("请重新登录。", 401);
  return context;
}

export function apiError(error: unknown) {
  if (error instanceof TimelineError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "操作失败，请稍后重试。" }, { status: 500 });
}

export async function readJson(request: Request) {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    throw new TimelineError("请求内容无效。", 400);
  }
}
