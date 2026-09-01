import { NextResponse } from "next/server";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const GENERIC_MESSAGE =
  "如果该邮箱获准且账户存在，密码重置邮件已经发送。";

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
    return NextResponse.json({ message: GENERIC_MESSAGE });
  }

  const supabase = await createClient();
  const origin = new URL(request.url).origin;
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm`,
  });

  if (error?.status === 429) {
    return NextResponse.json(
      { message: "重置邮件发送过于频繁，请等待一分钟后再试。" },
      { status: 429 },
    );
  }

  if (error) {
    return NextResponse.json(
      { message: "暂时无法发送重置邮件，请稍后重试。" },
      { status: 500 },
    );
  }

  return NextResponse.json({ message: GENERIC_MESSAGE });
}
