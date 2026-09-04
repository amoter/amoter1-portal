import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { TrashClient } from "@/components/timeline/trash-client";
import { getPortalContext, getTrashData } from "@/lib/timeline/server";

export const dynamic = "force-dynamic";

export default async function TrashPage() {
  const context = await getPortalContext();
  if (!context) redirect("/login");
  const data = await getTrashData(context);
  return (
    <main className="portal-shell">
      <SiteHeader backHref="/" current="trash" />
      <div className="timeline-column trash-column">
        <div className="page-title">
          <p className="eyebrow">TRASH</p>
          <h1>回收站</h1>
          <p>这里的内容不会自动清理。永久删除前，建议先导出一份备份。</p>
        </div>
        <TrashClient data={data} />
      </div>
    </main>
  );
}
