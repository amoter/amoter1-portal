"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { TimelinePost, TimelineReply } from "@/lib/timeline/types";
import { Composer } from "./composer";
import { PostCard, ReplyItem } from "./post-card";
import { ArrowDownIcon, IconButton } from "@/components/icons";

export function ThreadClient({
  post,
  initialReplies,
  initialCursor,
  userId,
}: {
  post: TimelinePost;
  initialReplies: TimelineReply[];
  initialCursor: string | null;
  userId: string;
}) {
  const resetKey = `${post.updatedAt}:${post.replyCount}:${initialReplies.map((reply) => `${reply.id}:${reply.updatedAt}`).join("|")}`;
  return <ThreadState key={resetKey} post={post} initialReplies={initialReplies} initialCursor={initialCursor} userId={userId} />;
}

function ThreadState({
  post,
  initialReplies,
  initialCursor,
  userId,
}: {
  post: TimelinePost;
  initialReplies: TimelineReply[];
  initialCursor: string | null;
  userId: string;
}) {
  const router = useRouter();
  const [replies, setReplies] = useState(initialReplies);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);

  function refresh() {
    router.refresh();
  }

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    const response = await fetch(`/api/posts/${post.id}/replies?cursor=${encodeURIComponent(cursor)}`);
    const payload = (await response.json()) as { replies?: TimelineReply[]; nextCursor?: string | null };
    if (response.ok) {
      setReplies((current) => [...current, ...(payload.replies ?? [])]);
      setCursor(payload.nextCursor ?? null);
    }
    setLoading(false);
  }

  return (
    <>
      <PostCard post={post} userId={userId} onChanged={refresh} showQuickReply={false} detail />
      <section className="thread-composer">
        <h2>回复这条帖子</h2>
        <Composer kind="reply" userId={userId} postId={post.id} onDone={refresh} />
      </section>
      <section className="thread-replies" aria-label="全部回复">
        <div className="thread-heading"><h2>全部回复</h2><span>{post.replyCount}</span></div>
        {replies.length ? replies.map((reply) => <ReplyItem key={reply.id} reply={reply} userId={userId} onChanged={refresh} />) : <p className="thread-empty">还没有回复。</p>}
        {cursor && <IconButton className="load-more" label={loading ? "正在加载更多回复" : "加载更多回复"} onClick={() => void loadMore()} disabled={loading}><ArrowDownIcon /></IconButton>}
      </section>
    </>
  );
}
