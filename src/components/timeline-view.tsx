"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { SnowCanvas } from "@/components/snow-canvas";
import { Wordmark } from "@/components/wordmark";
import { Post, Reply } from "@/lib/timeline/types";

// 格式化时间为：2026.10.28 22:40
function formatDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const h = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${y}.${m}.${day} ${h}:${min}`;
  } catch {
    return dateStr;
  }
}

export function TimelineView({
  initialPosts,
  onReseal,
}: {
  initialPosts: Post[];
  onReseal?: () => void;
}) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [newContent, setNewContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 防误触二次删除状态：存储当前处于预备删除的 post ID
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const deleteTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 展开回复输入框的 post ID
  const [activeReplyPostId, setActiveReplyPostId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 发帖（留痕）
  async function handleCreatePost(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!newContent.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/timeline/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newContent }),
      });
      if (res.ok) {
        const created: Post = await res.json();
        setPosts((prev) => [created, ...prev]);
        setNewContent("");
        if (textareaRef.current) {
          textareaRef.current.style.height = "auto";
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  // 删帖：第一次变色，3秒内第二次点击真删
  async function handleDeleteClick(postId: string) {
    if (pendingDeleteId === postId) {
      // 确认删除
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
      setPendingDeleteId(null);

      // 乐观先更新界面
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      fetch(`/api/timeline/posts/${postId}`, { method: "DELETE" }).catch(console.error);
    } else {
      // 第一次点击，进入防误触倒计时
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
      setPendingDeleteId(postId);
      deleteTimerRef.current = setTimeout(() => {
        setPendingDeleteId(null);
      }, 3500);
    }
  }

  // 回复发送
  async function handleSendReply(postId: string) {
    if (!replyContent.trim()) return;

    const content = replyContent;
    setReplyContent("");
    setActiveReplyPostId(null);

    try {
      const res = await fetch(`/api/timeline/posts/${postId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        const reply: Reply = await res.json();
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, replies: [...(p.replies || []), reply] } : p
          )
        );
      }
    } catch (err) {
      console.error(err);
    }
  }

  // 动态自动伸展输入框高度
  function handleTextareaInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setNewContent(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${e.target.scrollHeight}px`;
  }

  // 清理计时器
  useEffect(() => {
    return () => {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    };
  }, []);

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      {/* 背景：雪泥鸿爪画布（鼠标划动留爪印、点击惊鸿踏雪） */}
      <SnowCanvas />

      {/* 前景内容容器 */}
      <div className="relative z-10 min-h-dvh flex flex-col justify-between px-6 py-8 sm:px-16 sm:py-12 max-w-[720px] mx-auto w-full">
        {/* 顶部标题区（沿用主页极简规范） */}
        <header className="fade-in flex items-center justify-between text-xs tracking-[0.3em] text-(--fg-muted)">
          <Wordmark />
          <div className="flex items-center gap-3.5">
            {onReseal && (
              <button
                type="button"
                onClick={onReseal}
                className="font-serif-cn text-[12px] tracking-[0.2em] text-(--fg-muted) transition-colors hover:text-[#a8382b] cursor-pointer"
                title="重新封印动态"
              >
                缄封
              </button>
            )}
            <span className="font-serif-cn tracking-widest text-[13px]">动态</span>
          </div>
        </header>

        {/* 主体区域 */}
        <main className="my-14 flex-1">
          {/* 发帖输入区：多行文本保留换行，发丝细线包裹 */}
          <section className="fade-in d1 border-b border-(--line-subtle) pb-8 mb-12">
          <form onSubmit={handleCreatePost}>
            <textarea
              ref={textareaRef}
              rows={2}
              value={newContent}
              onChange={handleTextareaInput}
              placeholder="今日所感，随时留痕..."
              className="text-safe-zone w-full bg-transparent resize-none outline-none font-serif-cn text-[16px] sm:text-[17px] leading-[1.8] text-(--fg-ink) placeholder:text-(--fg-muted)/60"
            />
            <div className="flex justify-end mt-3">
              <button
                type="submit"
                disabled={!newContent.trim() || isSubmitting}
                className="font-serif-cn text-xs tracking-[0.2em] px-4 py-1.5 border border-(--line-subtle) rounded-[2px] text-(--fg-muted) hover:text-(--fg-ink) hover:border-(--fg-ink)/40 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-currentColor"
              >
                {isSubmitting ? "留存中..." : "留痕"}
              </button>
            </div>
          </form>
        </section>

        {/* 动态时间倒序列表 */}
        <section className="fade-in d2 space-y-10">
          {posts.length === 0 ? (
            <p className="font-serif-cn text-sm text-(--fg-muted) py-8">雪后初霁，暂无留痕。</p>
          ) : (
            posts.map((post, index) => {
              // 越旧的帖子透明度逐渐降低，最低约 0.5；鼠标悬停时恢复 1
              const baseOpacity = Math.max(0.5, 1 - index * 0.05);
              const isDeleting = pendingDeleteId === post.id;

              return (
                <article
                  key={post.id}
                  style={{ opacity: baseOpacity }}
                  className="group pt-8 first:pt-0 border-t first:border-t-0 border-(--line-subtle) transition-opacity duration-300 hover:!opacity-100"
                >
                  {/* 上方：小号淡灰日期 */}
                  <div className="flex items-center justify-between text-xs tracking-wider text-(--fg-muted)/80 font-serif-cn mb-3">
                    <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>

                    {/* 操作区：细线条图标，桌面悬停显示，手机常显 */}
                    <div className="flex items-center gap-3 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      {/* 回复按钮 */}
                      <button
                        type="button"
                        aria-label="回复该条动态"
                        title="回复"
                        onClick={() =>
                          setActiveReplyPostId(activeReplyPostId === post.id ? null : post.id)
                        }
                        className="text-(--fg-muted) hover:text-(--fg-ink) transition-colors p-1 rounded focus-visible:outline-2 focus-visible:outline-currentColor"
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                      </button>

                      {/* 删除按钮（带防误触二次确认：初次点击变深橙红并加提示） */}
                      <button
                        type="button"
                        aria-label={isDeleting ? "再点一次确认彻底删除" : "删除该条动态"}
                        title={isDeleting ? "再点一次确认删除" : "删除"}
                        onClick={() => handleDeleteClick(post.id)}
                        className={`transition-colors p-1 rounded focus-visible:outline-2 focus-visible:outline-currentColor ${
                          isDeleting
                            ? "text-red-700 font-medium scale-110"
                            : "text-(--fg-muted) hover:text-(--fg-ink)"
                        }`}
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* 帖子正文：多行保留换行，字号 16-17px，行高 1.8 */}
                  <div className="text-safe-zone font-serif-cn text-[16px] sm:text-[17px] leading-[1.8] text-(--fg-ink) whitespace-pre-wrap">
                    {post.content}
                  </div>

                  {/* 展开的单行回复输入框 */}
                  {activeReplyPostId === post.id && (
                    <div className="mt-4 pl-4 border-l border-(--line-subtle)">
                      <input
                        type="text"
                        autoFocus
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSendReply(post.id);
                          } else if (e.key === "Escape") {
                            setActiveReplyPostId(null);
                          }
                        }}
                        placeholder="写下回音，回车发送..."
                        className="w-full bg-transparent outline-none font-serif-cn text-[14px] text-(--fg-ink) placeholder:text-(--fg-muted)/60 py-1"
                      />
                    </div>
                  )}

                  {/* 回复列表：左侧细线缩进 */}
                  {post.replies && post.replies.length > 0 && (
                    <div className="text-safe-zone mt-5 space-y-3 pl-4 border-l border-(--line-subtle)">
                      {post.replies.map((reply) => (
                        <div key={reply.id} className="text-sm font-serif-cn leading-relaxed">
                          <span className="text-xs text-(--fg-muted)/70 mr-2">
                            {formatDate(reply.createdAt)}
                          </span>
                          <span className="text-(--fg-ink)/90">{reply.content}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      </main>

      {/* 底部统一页脚 */}
      <footer className="fade-in text-xs text-(--fg-muted) pt-12">
        <div className="flex justify-between items-center border-t border-(--line-subtle) pt-6">
          <span className="font-serif-cn tracking-[0.2em]">雪泥鸿爪</span>
          <Link href="/" className="hover:text-(--fg-ink) transition-colors font-serif-cn tracking-[0.2em]">
            回望主页
          </Link>
        </div>
      </footer>
      </div>
    </div>
  );
}
