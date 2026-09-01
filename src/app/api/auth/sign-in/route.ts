import { NextResponse } from "next/server";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const INVALID_CREDENTIALS = "邮箱或密码不正确。";

export async function POST(request: Request) {
  if (!isPortalConfigured()) {
    return NextResponse.json(
      { message: "网站尚未完成认证配置。" },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    password?: unknown;
  } | null;
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password || email !== getAllowedEmail()) {
    return NextResponse.json({ message: INVALID_CREDENTIALS }, { status: 401 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || data.user?.email?.toLowerCase() !== getAllowedEmail()) {
    if (data.session) await supabase.auth.signOut();
    return NextResponse.json({ message: INVALID_CREDENTIALS }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
