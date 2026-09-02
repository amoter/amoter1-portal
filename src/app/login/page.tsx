import { redirect } from "next/navigation";
import Image from "next/image";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";
import { ThemeToggle } from "@/components/theme-toggle";

export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; status?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  if (isPortalConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user?.email?.toLowerCase() === getAllowedEmail()) redirect("/");
  }

  const params = await searchParams;
  const initialMessage =
    params.status === "password-updated"
      ? { tone: "success" as const, text: "密码已更新，请使用新密码登录。" }
      : params.error === "invalid-recovery-link"
        ? {
            tone: "error" as const,
            text: "密码重置链接无效或已过期，请重新申请。",
          }
        : null;

  return (
    <main className="shell">
      <section className="card login-card">
        <div className="login-theme-toggle"><ThemeToggle /></div>
        <div className="login-avatar"><Image src="/avatar.jpg" alt="" width={64} height={64} /></div>
        <p className="eyebrow login-brand">amoter1.com</p>
        <h1>进入私人空间</h1>
        <p className="login-subtitle">使用登记邮箱和密码登录。</p>
        <LoginForm
          configured={isPortalConfigured()}
          initialMessage={initialMessage}
        />
      </section>
    </main>
  );
}
