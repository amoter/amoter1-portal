import { NextResponse } from "next/server";
import { apiError, requireApiContext } from "@/lib/timeline/http";
import { normalizeMonth } from "@/lib/timeline/date";
import { getTimelinePage } from "@/lib/timeline/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireApiContext();
    const url = new URL(request.url);
    const month = normalizeMonth(url.searchParams.get("month"));
    const page = await getTimelinePage(context, month, url.searchParams.get("cursor"));
    return NextResponse.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
