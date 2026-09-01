import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ThreadClient } from "@/components/timeline/thread-client";
import { ThemeToggle } from "@/components/theme-toggle";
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
        <Link className="back-link" href="/">← 返回时间线</Link>
        <nav className="header-actions" aria-label="门户导航"><ThemeToggle /><Link className="header-link" href="/trash">回收站</Link></nav>
      </header>
      <div className="timeline-column thread-column">
        <div className="page-title"><p className="eyebrow">THREAD</p><h1>完整讨论</h1></div>
        <ThreadClient post={post} initialReplies={replyPage.replies} initialCursor={replyPage.nextCursor} userId={context.user.id} />
      </div>
    </main>
  );
}
