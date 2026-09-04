"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { TimelinePost, TimelineReply } from "@/lib/timeline/types";
import { Composer } from "./composer";
import { PostCard } from "./post-card";
import { ReplyItem } from "./reply-item";
import { ArrowDownIcon, IconButton } from "@/components/common/icons";
import { mergeTimelineReplies } from "@/lib/timeline/reconcile";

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
  const router = useRouter();
  const [currentPost, setCurrentPost] = useState(post);
  const [replies, setReplies] = useState(initialReplies);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const activePostId = useRef(post.id);
  const loadedAdditionalReplies = useRef(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (activePostId.current !== post.id) {
        activePostId.current = post.id;
        loadedAdditionalReplies.current = false;
        setCurrentPost(post);
        setReplies(initialReplies);
        setCursor(initialCursor);
        setError("");
        return;
      }
      setCurrentPost(post);
      setReplies((current) => mergeTimelineReplies(initialReplies, current));
      if (!loadedAdditionalReplies.current) setCursor(initialCursor);
    });
    return () => {
      cancelled = true;
    };
  }, [post, initialReplies, initialCursor]);

  const refresh = useCallback(() => {
    router.refresh();
  }, [router]);

  const removeReply = useCallback(
    (reply: TimelineReply) => {
      setReplies((current) => current.filter((item) => item.id !== reply.id));
      setCurrentPost((current) => ({
        ...current,
        replyCount: Math.max(0, current.replyCount - 1),
      }));
      router.refresh();
    },
    [router],
  );

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/posts/${currentPost.id}/replies?cursor=${encodeURIComponent(cursor)}`,
      );
      const payload = (await response.json()) as {
        replies?: TimelineReply[];
        nextCursor?: string | null;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "加载回复失败。");
      setReplies((current) => mergeTimelineReplies(current, payload.replies ?? []));
      loadedAdditionalReplies.current = true;
      setCursor(payload.nextCursor ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "加载回复失败。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PostCard
        post={currentPost}
        userId={userId}
        onChanged={refresh}
        onRemoved={() => router.replace("/")}
        showQuickReply={false}
        detail
      />
      <section className="thread-composer">
        <h2>回复这条帖子</h2>
        <Composer kind="reply" userId={userId} postId={currentPost.id} onDone={refresh} />
      </section>
      <section className="thread-replies" aria-label="全部回复">
        <div className="thread-heading">
          <h2>全部回复</h2>
          <span>{currentPost.replyCount}</span>
        </div>
        {replies.length ? (
          replies.map((reply) => (
            <ReplyItem
              key={reply.id}
              reply={reply}
              userId={userId}
              onChanged={refresh}
              onRemoved={removeReply}
            />
          ))
        ) : (
          <p className="thread-empty">还没有回复。</p>
        )}
        {cursor && (
          <IconButton
            className="load-more"
            label={loading ? "正在加载更多回复" : "加载更多回复"}
            onClick={() => void loadMore()}
            disabled={loading}
          >
            <ArrowDownIcon />
          </IconButton>
        )}
        {error && <p className="inline-error centered">{error}</p>}
      </section>
    </>
  );
}
