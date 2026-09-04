import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { updateSession } from "@/lib/supabase/proxy";
export async function proxy(request: NextRequest) {
  if (request.nextUrl.hostname === "www.amoter1.com") {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.hostname = "amoter1.com";
    url.port = "";
    return NextResponse.redirect(url, 308);
  }
  if (!hasSupabaseConfig()) return NextResponse.next({ request });
  return updateSession(request);
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
