import { redirect } from "next/navigation";
import { signOut } from "@/app/actions";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (!isPortalConfigured()) return <main className="shell"><section className="card setup-card"><p className="eyebrow">amoter1.com</p><h1>门户正在配置</h1><p>在 Vercel 中设置 Supabase 连接信息与唯一允许登录的邮箱后，这里会自动成为你的私人空间。</p></section></main>;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const currentUser = user;
  if (currentUser.email?.toLowerCase() !== getAllowedEmail()) redirect("/login?error=not-allowed");
  return <main className="shell"><section className="portal-card"><div className="portal-header"><div><p className="eyebrow">amoter1.com</p><h1>你的私人空间</h1></div><form action={signOut}><button className="ghost-button" type="submit">退出登录</button></form></div><div className="portal-content"><span className="status-dot" aria-hidden="true" /><p className="status-label">门户已就绪</p><h2>知识库即将上线</h2><p>这里会成为你保存想法、链接和笔记的地方。现在先把这个安静的入口留给你自己。</p></div></section></main>;
}
