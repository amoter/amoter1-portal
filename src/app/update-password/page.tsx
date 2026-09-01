import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { UpdatePasswordForm } from "./update-password-form";

export const dynamic = "force-dynamic";

export default async function UpdatePasswordPage() {
  if (!isPortalConfigured()) redirect("/login");

  const cookieStore = await cookies();
  if (cookieStore.get("password-recovery")?.value !== "active") {
    redirect("/login?error=invalid-recovery-link");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user?.email?.toLowerCase() !== getAllowedEmail()) {
    redirect("/login?error=invalid-recovery-link");
  }

  return (
    <main className="shell">
      <section className="card login-card">
        <p className="eyebrow">amoter1.com</p>
        <h1>设置新密码</h1>
        <p>新密码至少需要 10 位。建议使用密码管理器生成并保存。</p>
        <UpdatePasswordForm />
      </section>
    </main>
  );
}
