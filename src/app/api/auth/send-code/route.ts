import { NextResponse } from "next/server";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isPortalConfigured()) {
    return NextResponse.json(
      { message: "网站尚未完成认证配置。" },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
  } | null;
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!email || email !== getAllowedEmail()) {
    return NextResponse.json({ ok: true });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });

  if (error?.status === 429) {
    return NextResponse.json(
      { message: "验证码发送过于频繁，请等待一分钟后再试。" },
      { status: 429 },
    );
  }

  if (error) {
    return NextResponse.json(
      { message: "暂时无法发送验证码，请稍后重试。" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
