import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  createSessionToken,
  getAllowedEmail,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/auth";

const INVALID_CREDENTIALS = "邮箱或密码不正确。";

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const allowedEmail = getAllowedEmail();

  if (!supabaseUrl || !supabaseKey || !allowedEmail) {
    return NextResponse.json(
      { message: "网站尚未完成认证配置。" },
      { status: 503 }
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
    return NextResponse.json({ message: INVALID_CREDENTIALS }, { status: 401 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || data.user?.email?.toLowerCase() !== allowedEmail) {
    return NextResponse.json({ message: INVALID_CREDENTIALS }, { status: 401 });
  }

  const token = await createSessionToken(email);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, token, SESSION_COOKIE_OPTIONS);
  return response;
}
