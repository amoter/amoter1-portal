import { NextResponse } from "next/server";
import { apiError, requireApiContext } from "@/lib/timeline/http";
import { createPostDraft } from "@/lib/timeline/mutations";

export async function POST() {
  try {
    const context = await requireApiContext();
    const id = await createPostDraft(context);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
