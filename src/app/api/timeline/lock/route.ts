import { NextResponse } from "next/server";
import { SEAL_COOKIE_OPTIONS, TIMELINE_SEAL_COOKIE } from "@/lib/timeline/seal";

export async function POST() {
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  res.cookies.set(TIMELINE_SEAL_COOKIE, "", {
    ...SEAL_COOKIE_OPTIONS,
    maxAge: 0,
  });
  return res;
}
