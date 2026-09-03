import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions";
import { TimelineClient } from "@/components/timeline/timeline-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { DownloadIcon, IconButton, IconLink, ImagePlusIcon, LogOutIcon, TrashIcon } from "@/components/icons";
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
        <Link className="brand" href="/"><span className="brand-mark"><Image src="/favicon-feather-v1-96.png" alt="" width={38} height={38} /></span><strong>amoter1.com</strong></Link>
        <nav className="header-actions" aria-label="门户导航">
          <ThemeToggle />
          <IconLink className="header-link" href="/transfer" label="图片传输"><ImagePlusIcon /></IconLink>
          <IconLink className="header-link" href="/api/export" label="导出备份"><DownloadIcon /></IconLink>
          <Link className="header-link" href="/trash" aria-label="回收站" title="回收站"><TrashIcon /></Link>
          <form action={signOut}><IconButton type="submit" className="header-link" label="退出登录"><LogOutIcon /></IconButton></form>
        </nav>
      </header>
      <div className="timeline-column">
        <section className="timeline-intro"><p className="eyebrow hero-eyebrow">TRACES IN SNOW</p><h1 className="hero-title"><span>人生到处知何似</span><span>应似飞鸿踏雪泥</span></h1><p className="hero-subtitle"><span>泥上偶然留指爪</span><span>鸿飞那复计东西</span></p></section>
        <TimelineClient initialPage={initialPage} months={months} selectedMonth={selectedMonth} userId={context.user.id} />
      </div>
    </main>
  );
}
