import { type NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  verifyApiMemoryToken,
  verifySessionToken,
} from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = (request.headers.get("host") || "").toLowerCase();

  if (host.startsWith("www.amoter1.com")) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.protocol = "https";
    redirectUrl.host = "amoter1.com";
    return NextResponse.redirect(redirectUrl, 308);
  }

  // 登录、退出、找回密码接口及安卓安装包放行
  if (pathname.startsWith("/api/auth/") || pathname === "/amoter.apk") {
    return NextResponse.next();
  }

  // 允许携带有效 AI_MEMORY_TOKEN 的 AGY 客户端直接读写待办与藏书知识库接口
  if (
    (pathname === "/api/todo" ||
      pathname.startsWith("/api/todo/") ||
      pathname === "/api/kb" ||
      pathname.startsWith("/api/kb/")) &&
    verifyApiMemoryToken(request)
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const isAuthenticated = await verifySessionToken(token);

  if (pathname === "/login") {
    if (isAuthenticated) {
      const nextParam = request.nextUrl.searchParams.get("next");
      const target =
        nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : "/";
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.next();
  }

  if (!isAuthenticated) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "未登录或会话已过期。" }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|apk)$).*)",
  ],
};
