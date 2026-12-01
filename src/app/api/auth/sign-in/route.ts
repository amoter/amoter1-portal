import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  createSessionToken,
  getAllowedEmail,
  getSessionCookieOptions,
  SESSION_COOKIE,
} from "@/lib/auth";
import {
  hasLocalCredential,
  saveLocalPassword,
  verifyLocalPassword,
} from "@/lib/local-auth";

const INVALID_CREDENTIALS = "邮箱或密钥不正确。";

export async function POST(request: Request) {
  const allowedEmail = getAllowedEmail();
  if (!allowedEmail) {
    return NextResponse.json(
      { error: "网站尚未完成认证配置。" },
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

  if (!email || !password || email !== allowedEmail) {
    return NextResponse.json({ error: INVALID_CREDENTIALS }, { status: 401 });
  }

  // 1. 优先使用服务器本地加密哈希核验（毫秒级，彻底摆脱 Supabase 休眠依赖）
  if (hasLocalCredential(allowedEmail)) {
    if (!verifyLocalPassword(allowedEmail, password)) {
      return NextResponse.json({ error: INVALID_CREDENTIALS }, { status: 401 });
    }

    const token = await createSessionToken(email);
    const response = NextResponse.json({ ok: true, mode: "local" });
    response.cookies.set(SESSION_COOKIE, token, getSessionCookieOptions());
    return response;
  }

  // 2. 首次尚未落盘本地哈希时：向 Supabase 验证一次并自动生成本地不可逆 scrypt 哈希存档
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { error: "尚未初始化本地登录密钥，且未配置外部认证源。" },
      { status: 503 },
    );
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      const msg = (error.message || "").toLowerCase();
      if (msg.includes("fetch failed") || (error.status && error.status >= 500)) {
        return NextResponse.json(
          { error: "外部认证服务暂时无法连接，请确认服务在线后首次登录以完成本地绑定。" },
          { status: 503 },
        );
      }
      return NextResponse.json({ error: INVALID_CREDENTIALS }, { status: 401 });
    }

    if (data.user?.email?.toLowerCase() !== allowedEmail) {
      return NextResponse.json({ error: INVALID_CREDENTIALS }, { status: 401 });
    }

    // 自动写入本地不可逆加密指纹，后续所有登录不再依赖外部网络
    try {
      saveLocalPassword(allowedEmail, password);
    } catch {
      // 若磁盘只读等极端情况也不阻断本次登录
    }

    const token = await createSessionToken(email);
    const response = NextResponse.json({ ok: true, mode: "bootstrapped" });
    response.cookies.set(SESSION_COOKIE, token, getSessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json(
      { error: "认证服务连接超时，请稍后重试。" },
      { status: 503 },
    );
  }
}
