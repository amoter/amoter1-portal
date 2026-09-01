import { NextResponse, type NextRequest } from "next/server";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("error", "invalid-recovery-link");

  if (!isPortalConfigured()) return NextResponse.redirect(loginUrl);

  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  if (!tokenHash || type !== "recovery") {
    return NextResponse.redirect(loginUrl);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "recovery",
  });

  if (error || data.user?.email?.toLowerCase() !== getAllowedEmail()) {
    if (data.session) await supabase.auth.signOut();
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.redirect(
    new URL("/update-password", request.url),
  );
  response.cookies.set("password-recovery", "active", {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    maxAge: 10 * 60,
    path: "/",
  });
  return response;
}
