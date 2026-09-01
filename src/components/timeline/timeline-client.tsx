"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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

  return (
    <>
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
        {posts.length ? posts.map((post) => <PostCard key={post.id} post={post} userId={userId} onChanged={refresh} />) : (
          <div className="empty-state"><span>✦</span><h3>这个月还没有内容</h3><p>从上面的输入框发布第一条记录吧。</p></div>
        )}
      </section>
      {nextCursor && <button className="load-more" type="button" onClick={() => void loadMore()} disabled={loading}>{loading ? "加载中…" : "加载更早内容"}</button>}
      {error && <p className="inline-error centered">{error}</p>}
    </>
  );
}
