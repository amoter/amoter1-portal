import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { ThreadClient } from "@/components/timeline/thread-client";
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
      <SiteHeader backHref="/" current="thread" />
      <div className="timeline-column thread-column">
        <div className="page-title">
          <p className="eyebrow">THREAD</p>
          <h1>完整讨论</h1>
        </div>
        <ThreadClient
          post={post}
          initialReplies={replyPage.replies}
          initialCursor={replyPage.nextCursor}
          userId={context.user.id}
        />
      </div>
    </main>
  );
}
