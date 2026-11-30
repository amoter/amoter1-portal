import { NextResponse } from "next/server";
import { NOTES_SEAL_COOKIE } from "@/lib/notes/seal";
import { SEAL_COOKIE_OPTIONS, SEAL_VAULT_COOKIE } from "@/lib/seal/vault";
import { TIMELINE_SEAL_COOKIE } from "@/lib/timeline/seal";

export async function POST() {
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  const expired = { ...SEAL_COOKIE_OPTIONS, maxAge: 0 };
  res.cookies.set(SEAL_VAULT_COOKIE, "", expired);
  res.cookies.set(TIMELINE_SEAL_COOKIE, "", expired);
  res.cookies.set(NOTES_SEAL_COOKIE, "", expired);
  return res;
}
