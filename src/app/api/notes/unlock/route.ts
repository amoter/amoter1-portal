import { NextResponse } from "next/server";
import {
  NOTES_SEAL_COOKIE,
  SEAL_COOKIE_OPTIONS,
  checkSealRateLimit,
  clearSealFailures,
  createNotesSealToken,
  getClientKey,
  getConfiguredSealCode,
  recordSealFailure,
  verifySealCode,
} from "@/lib/notes/seal";
import { readBoard, readMemory } from "@/lib/notes/store";

export async function POST(req: Request) {
  if (!getConfiguredSealCode()) {
    return NextResponse.json({ error: "尚未配置封印口令" }, { status: 503 });
  }

  const clientKey = getClientKey(req);
  const limit = checkSealRateLimit(clientKey);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `尝试过多，请 ${limit.retryAfterSec} 秒后再试`,
        retryAfterSec: limit.retryAfterSec,
      },
      { status: 429 },
    );
  }

  let code = "";
  try {
    const body = (await req.json()) as { code?: unknown };
    code = typeof body?.code === "string" ? body.code.trim() : "";
  } catch {
    code = "";
  }

  if (!verifySealCode(code)) {
    const fail = recordSealFailure(clientKey);
    if (fail.locked) {
      return NextResponse.json(
        {
          error: `尝试过多，请 ${fail.retryAfterSec} 秒后再试`,
          retryAfterSec: fail.retryAfterSec,
        },
        { status: 429 },
      );
    }
    return NextResponse.json({ error: "口令不符" }, { status: 401 });
  }

  clearSealFailures(clientKey);
  const notes = readBoard();
  const memory = readMemory();
  const token = createNotesSealToken();

  const res = NextResponse.json(
    { ok: true, notes, memory },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(NOTES_SEAL_COOKIE, token, SEAL_COOKIE_OPTIONS);
  return res;
}
