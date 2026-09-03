import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ThreadClient } from "@/components/timeline/thread-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { ChevronLeftIcon, DownloadIcon, IconLink, ImagePlusIcon, TrashIcon } from "@/components/icons";
import { getPortalContext, getPostDetail, getRepliesPage } from "@/lib/timeline/server";

export const dynamic = "force-dynamic";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const context = await getPortalContext();
  if (!context) redirect("/login");
  const { id } = await params;
  const post = await getPostDetail(context, id);
  if (!post) notFound();
  const replyPage = await getRepliesPage(context, id);
  return (
    <main className="portal-shell">
      <header className="site-header compact-header">
        <Link className="back-link" href="/" aria-label="返回时间线" title="返回时间线"><ChevronLeftIcon /></Link>
        <nav className="header-actions" aria-label="门户导航"><ThemeToggle /><IconLink className="header-link" href="/transfer" label="图片传输"><ImagePlusIcon /></IconLink><IconLink className="header-link" href="/api/export" label="导出备份"><DownloadIcon /></IconLink><Link className="header-link" href="/trash" aria-label="回收站" title="回收站"><TrashIcon /></Link></nav>
      </header>
      <div className="timeline-column thread-column">
        <div className="page-title"><p className="eyebrow">THREAD</p><h1>完整讨论</h1></div>
        <ThreadClient post={post} initialReplies={replyPage.replies} initialCursor={replyPage.nextCursor} userId={context.user.id} />
      </div>
    </main>
  );
}
