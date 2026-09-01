"use client";

import { useEffect, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownIcon, IconButton, TrashIcon } from "@/components/icons";
import type { TimelinePage, TimelinePost } from "@/lib/timeline/types";
import { Composer } from "./composer";
import { PostCard } from "./post-card";

function monthLabel(month: string) {
  const [year, value] = month.split("-");
  return `${year} 年 ${Number(value)} 月`;
}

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
  const resetKey = `${selectedMonth}:${initialPage.posts
    .map((post) => `${post.id}:${post.updatedAt}:${post.replyCount}:${post.recentReplies.map((reply) => `${reply.id}:${reply.updatedAt}`).join(",")}`)
    .join("|")}`;
  return <TimelineState key={resetKey} initialPage={initialPage} months={months} selectedMonth={selectedMonth} userId={userId} />;
}

function TimelineState({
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

  useEffect(() => {
    const media = window.matchMedia("(pointer: fine)");
    const update = () => setDragEnabled(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  function refresh() {
    router.refresh();
  }

  async function loadMore() {
    if (!nextCursor || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/posts?month=${selectedMonth}&cursor=${encodeURIComponent(nextCursor)}`);
      const payload = (await response.json()) as TimelinePage & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "加载失败。" );
      setPosts((current) => [...current, ...payload.posts]);
      setNextCursor(payload.nextCursor);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "加载失败。" );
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
      const response = await fetch(`/api/posts/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "trash" }) });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "操作失败。");
      endDrag();
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败。");
    } finally {
      setDragBusy(false);
    }
  }

  return (
    <>
      {draggingId && <div className={`drag-trash-zone${dragOverTrash ? " is-over" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragOverTrash(true); }} onDragLeave={() => setDragOverTrash(false)} onDrop={(event) => void dropToTrash(event)} role="button" aria-label="将帖子移入回收站" title="将帖子移入回收站"><TrashIcon /><span className="visually-hidden">松开以移入回收站</span></div>}
      <Composer kind="post" userId={userId} onDone={refresh} />
      <div className="month-toolbar">
        <div>
          <p className="section-kicker">月度归档</p>
          <h2>{monthLabel(selectedMonth)}</h2>
        </div>
        <label className="month-select-label">
          <span className="visually-hidden">选择月份</span>
          <select value={selectedMonth} onChange={(event) => router.push(`/?month=${event.target.value}`)}>
            {months.map((month) => <option value={month} key={month}>{monthLabel(month)}</option>)}
          </select>
        </label>
      </div>
      <section className="timeline-list" aria-live="polite">
        {posts.length ? posts.map((post) => <PostCard key={post.id} post={post} userId={userId} onChanged={refresh} draggable={dragEnabled} dragging={draggingId === post.id} onDragStart={(event) => startDrag(event, post.id)} onDragEnd={endDrag} />) : (
          <div className="empty-state"><span>✦</span><h3>这个月还没有内容</h3><p>从上面的输入框发布第一条记录吧。</p></div>
        )}
      </section>
      {nextCursor && <IconButton className="load-more" label={loading ? "正在加载更早内容" : "加载更早内容"} onClick={() => void loadMore()} disabled={loading}><ArrowDownIcon /></IconButton>}
      {error && <p className="inline-error centered">{error}</p>}
    </>
  );
}
