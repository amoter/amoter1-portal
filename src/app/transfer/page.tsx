import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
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
      <SiteHeader backHref="/" current="transfer" />
      <div className="timeline-column transfer-column">
        <div className="page-title transfer-title">
          <p className="eyebrow">IMAGE TRANSFER</p>
          <h1>临时图片传输</h1>
          <p>原图保留，上传后 24 小时自动清理。只有登录这个私人门户的设备可以访问。</p>
        </div>
        <TransferClient initialTransfers={transfers} />
      </div>
    </main>
  );
}
