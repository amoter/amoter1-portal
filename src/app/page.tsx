import { redirect } from "next/navigation";
import { Hero } from "@/components/layout/hero";
import { SiteHeader } from "@/components/layout/site-header";
import { TimelineClient } from "@/components/timeline/timeline-client";
import { isPortalConfigured } from "@/lib/auth";
import { normalizeMonth } from "@/lib/timeline/date";
import { getPortalContext, getTimelinePage, listMonths } from "@/lib/timeline/server";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  if (!isPortalConfigured()) {
    return (
      <main className="shell">
        <section className="card setup-card">
          <p className="eyebrow">amoter1.com</p>
          <h1>门户正在配置</h1>
          <p>
            在 Vercel 中设置 Supabase 连接信息与唯一允许登录的邮箱后，这里会自动成为你的私人空间。
          </p>
        </section>
      </main>
    );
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
      <SiteHeader />
      <div className="timeline-column">
        <Hero />
        <TimelineClient
          initialPage={initialPage}
          months={months}
          selectedMonth={selectedMonth}
          userId={context.user.id}
        />
      </div>
    </main>
  );
}
