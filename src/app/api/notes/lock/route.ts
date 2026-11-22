import { NextResponse } from "next/server";
import { NOTES_SEAL_COOKIE, SEAL_COOKIE_OPTIONS } from "@/lib/notes/seal";

export async function POST() {
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(NOTES_SEAL_COOKIE, "", {
    ...SEAL_COOKIE_OPTIONS,
    maxAge: 0,
  });
  return res;
}
