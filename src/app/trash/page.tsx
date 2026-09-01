import Link from "next/link";
import { redirect } from "next/navigation";
import { TrashClient } from "@/components/timeline/trash-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { getPortalContext, getTrashData } from "@/lib/timeline/server";

export const dynamic = "force-dynamic";

export default async function TrashPage() {
  const context = await getPortalContext();
  if (!context) redirect("/login");
  const data = await getTrashData(context);
  return (
    <main className="portal-shell">
      <header className="site-header compact-header"><Link className="back-link" href="/">← 返回时间线</Link><nav className="header-actions" aria-label="门户导航"><ThemeToggle /><a className="header-link" href="/api/export">导出备份</a></nav></header>
      <div className="timeline-column trash-column">
        <div className="page-title"><p className="eyebrow">TRASH</p><h1>回收站</h1><p>这里的内容不会自动清理。永久删除前，建议先导出一份备份。</p></div>
        <TrashClient data={data} />
      </div>
    </main>
  );
}
