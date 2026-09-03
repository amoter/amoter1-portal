import Link from "next/link";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { ChevronLeftIcon, DownloadIcon, IconLink, ImagePlusIcon, TrashIcon } from "@/components/icons";
import { getPortalContext } from "@/lib/timeline/server";
import { listTransfers } from "@/lib/transfer/server";
import { TransferClient } from "@/components/transfer/transfer-client";

export const dynamic = "force-dynamic";

export default async function TransferPage() {
  const context = await getPortalContext();
  if (!context) redirect("/login");
  const transfers = await listTransfers(context);
  return (
    <main className="portal-shell">
      <header className="site-header compact-header">
        <Link className="back-link" href="/" aria-label="返回时间线" title="返回时间线"><ChevronLeftIcon /></Link>
        <nav className="header-actions" aria-label="门户导航">
          <ThemeToggle />
          <IconLink className="header-link" href="/transfer" label="图片传输"><ImagePlusIcon /></IconLink>
          <IconLink className="header-link" href="/api/export" label="导出备份"><DownloadIcon /></IconLink>
          <Link className="header-link" href="/trash" aria-label="回收站" title="回收站"><TrashIcon /></Link>
        </nav>
      </header>
      <div className="timeline-column transfer-column">
        <div className="page-title transfer-title"><p className="eyebrow">IMAGE TRANSFER</p><h1>临时图片传输</h1><p>原图保留，上传后 24 小时自动清理。只有登录这个私人门户的设备可以访问。</p></div>
        <TransferClient initialTransfers={transfers} />
      </div>
    </main>
  );
}
