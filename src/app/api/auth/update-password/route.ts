import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isPortalConfigured()) {
    return NextResponse.json(
      { message: "网站尚未完成认证配置。" },
      { status: 503 },
    );
  }

  const cookieStore = await cookies();
  if (cookieStore.get("password-recovery")?.value !== "active") {
    return NextResponse.json(
      { message: "密码恢复会话无效或已过期，请重新申请。" },
      { status: 401 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user?.email?.toLowerCase() !== getAllowedEmail()) {
    return NextResponse.json(
      { message: "密码恢复会话无效或已过期，请重新申请。" },
      { status: 401 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    password?: unknown;
    confirmation?: unknown;
  } | null;
  const password =
    typeof body?.password === "string" ? body.password : "";
  const confirmation =
    typeof body?.confirmation === "string" ? body.confirmation : "";

  if (password.length < 10) {
    return NextResponse.json(
      { message: "新密码至少需要 10 位。" },
      { status: 400 },
    );
  }

  if (password !== confirmation) {
    return NextResponse.json(
      { message: "两次输入的密码不一致。" },
      { status: 400 },
    );
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return NextResponse.json(
      {
        message:
          error.code === "weak_password"
            ? "密码不符合安全要求，请换一个更强的密码。"
            : "暂时无法更新密码，请重新打开恢复邮件中的链接再试。",
      },
      { status: 400 },
    );
  }

  await supabase.auth.signOut();
  const response = NextResponse.json({ ok: true });
  response.cookies.delete("password-recovery");
  return response;
}
