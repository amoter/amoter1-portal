import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions";
import { TimelineClient } from "@/components/timeline/timeline-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { isPortalConfigured } from "@/lib/auth";
import { getPortalContext, getTimelinePage, listMonths, normalizeMonth } from "@/lib/timeline/server";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  if (!isPortalConfigured()) {
    return <main className="shell"><section className="card setup-card"><p className="eyebrow">amoter1.com</p><h1>门户正在配置</h1><p>在 Vercel 中设置 Supabase 连接信息与唯一允许登录的邮箱后，这里会自动成为你的私人空间。</p></section></main>;
  }
  const context = await getPortalContext();
  if (!context) redirect("/login");
  const params = await searchParams;
  const selectedMonth = normalizeMonth(params.month);
  const [initialPage, months] = await Promise.all([
    getTimelinePage(context, selectedMonth),
    listMonths(context),
  ]);
  if (!months.includes(selectedMonth)) months.unshift(selectedMonth);

  return (
    <main className="portal-shell">
      <header className="site-header">
        <Link className="brand" href="/"><span className="brand-mark"><Image src="/avatar.jpg" alt="" width={38} height={38} /></span><span><strong>amoter1.com</strong><small>私人动态</small></span></Link>
        <nav className="header-actions" aria-label="门户导航">
          <ThemeToggle />
          <a href="/api/export" className="header-link">导出备份</a>
          <Link className="header-link" href="/trash">回收站</Link>
          <form action={signOut}><button className="header-link" type="submit">退出</button></form>
        </nav>
      </header>
      <div className="timeline-column">
        <section className="timeline-intro"><p className="eyebrow">PRIVATE TIMELINE</p><h1>让时间留下回声</h1><p>文字、图片和一路延伸的想法，都安静地留在这里。</p></section>
        <TimelineClient initialPage={initialPage} months={months} selectedMonth={selectedMonth} userId={context.user.id} />
      </div>
    </main>
  );
}
