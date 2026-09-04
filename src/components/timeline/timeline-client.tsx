"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/components/common/empty-state";
import { ArrowDownIcon, IconButton, TrashIcon } from "@/components/common/icons";
import { monthLabel } from "@/lib/timeline/date";
import { mergeTimelinePosts } from "@/lib/timeline/reconcile";
import type { TimelinePage, TimelinePost, TimelineReply } from "@/lib/timeline/types";
import { Composer } from "./composer";
import { PostCard } from "./post-card";

export function TimelineClient({
  initialPage,
  months,
  selectedMonth,
  userId,
}: {
  initialPage: TimelinePage;
  months: string[];
  selectedMonth: string;
  userId: string;
}) {
  const router = useRouter();
  const [posts, setPosts] = useState<TimelinePost[]>(initialPage.posts);
  const [nextCursor, setNextCursor] = useState(initialPage.nextCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragEnabled, setDragEnabled] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverTrash, setDragOverTrash] = useState(false);
  const [dragBusy, setDragBusy] = useState(false);
  const activeMonth = useRef(selectedMonth);
  const loadedAdditionalPages = useRef(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (activeMonth.current !== selectedMonth) {
        activeMonth.current = selectedMonth;
        loadedAdditionalPages.current = false;
        setPosts(initialPage.posts);
        setNextCursor(initialPage.nextCursor);
        setError("");
        return;
      }

      setPosts((current) => mergeTimelinePosts(initialPage.posts, current));
      if (!loadedAdditionalPages.current) setNextCursor(initialPage.nextCursor);
    });
    return () => {
      cancelled = true;
    };
  }, [initialPage, selectedMonth]);

  useEffect(() => {
    const media = window.matchMedia("(pointer: fine)");
    const update = () => setDragEnabled(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const refresh = useCallback(() => {
    router.refresh();
  }, [router]);

  const removePost = useCallback(
    (postId: string) => {
      setPosts((current) => current.filter((post) => post.id !== postId));
      router.refresh();
    },
    [router],
  );

  const removeReply = useCallback(
    (reply: TimelineReply) => {
      setPosts((current) =>
        current.map((post) =>
          post.id === reply.postId
            ? {
                ...post,
                replyCount: Math.max(0, post.replyCount - 1),
                recentReplies: post.recentReplies.filter((item) => item.id !== reply.id),
              }
            : post,
        ),
      );
      router.refresh();
    },
    [router],
  );

  async function loadMore() {
    if (!nextCursor || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/posts?month=${selectedMonth}&cursor=${encodeURIComponent(nextCursor)}`,
      );
      const payload = (await response.json()) as TimelinePage & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "加载失败。");
      setPosts((current) => mergeTimelinePosts(current, payload.posts));
      loadedAdditionalPages.current = true;
      setNextCursor(payload.nextCursor);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "加载失败。");
    } finally {
      setLoading(false);
    }
  }

  function startDrag(event: DragEvent<HTMLElement>, id: string) {
    if (!dragEnabled) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    setDraggingId(id);
  }

  function endDrag() {
    setDraggingId(null);
    setDragOverTrash(false);
  }

  async function dropToTrash(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    if (!id || dragBusy) return;
    setDragBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/posts/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "trash" }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "操作失败。");
      endDrag();
      removePost(id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败。");
    } finally {
      setDragBusy(false);
    }
  }

  return (
    <>
      {draggingId && (
        <div
          className={`drag-trash-zone${dragOverTrash ? " is-over" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOverTrash(true);
          }}
          onDragLeave={() => setDragOverTrash(false)}
          onDrop={(event) => void dropToTrash(event)}
          role="button"
          aria-label="将帖子移入回收站"
          title="将帖子移入回收站"
        >
          <TrashIcon />
          <span className="visually-hidden">松开以移入回收站</span>
        </div>
      )}
      <Composer kind="post" userId={userId} onDone={refresh} />
      <div className="month-toolbar">
        <div>
          <p className="section-kicker">月度归档</p>
          <h2>{monthLabel(selectedMonth)}</h2>
        </div>
        <label className="month-select-label">
          <span className="visually-hidden">选择月份</span>
          <select
            value={selectedMonth}
            onChange={(event) => router.push(`/?month=${event.target.value}`)}
          >
            {months.map((month) => (
              <option value={month} key={month}>
                {monthLabel(month)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section className="timeline-list" aria-live="polite">
        {posts.length ? (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              userId={userId}
              onChanged={refresh}
              onRemoved={removePost}
              onReplyRemoved={removeReply}
              draggable={dragEnabled}
              dragging={draggingId === post.id}
              onDragStart={(event) => startDrag(event, post.id)}
              onDragEnd={endDrag}
            />
          ))
        ) : (
          <EmptyState title="这个月还没有内容" description="从上面的输入框发布第一条记录吧。" />
        )}
      </section>
      {nextCursor && (
        <IconButton
          className="load-more"
          label={loading ? "正在加载更早内容" : "加载更早内容"}
          onClick={() => void loadMore()}
          disabled={loading}
        >
          <ArrowDownIcon />
        </IconButton>
      )}
      {error && <p className="inline-error centered">{error}</p>}
    </>
  );
}
