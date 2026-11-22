"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SeasonToggle } from "@/components/season-toggle";
import { SnowCanvas } from "@/components/snow-canvas";
import { Wordmark } from "@/components/wordmark";
import type { NoteEntry } from "@/lib/notes/types";

function formatDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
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

function autoResizeTextarea(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

function ArtifactBox({ html }: { html: string }) {
  const [open, setOpen] = useState(true);

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="mb-2 inline-flex items-center gap-1.5 font-serif-cn text-[12px] tracking-[0.16em] text-(--fg-muted) transition-colors hover:text-(--fg-ink) cursor-pointer"
      >
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#a8382b]/75" />
        {open ? "收起小演示" : "展开小演示"}
      </button>
      {open && (
        <iframe
          title="留笺配菜演示"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={html}
          className="w-full min-h-[260px] rounded-[2px] border border-(--line-subtle) bg-(--bg-paper)"
        />
      )}
    </div>
  );
}

export function NotesView({
  initialNotes,
  initialMemory,
  onReseal,
}: {
  initialNotes: NoteEntry[];
  initialMemory: string;
  onReseal?: () => void;
}) {
  const [notes, setNotes] = useState<NoteEntry[]>(initialNotes);
  const [newContent, setNewContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAiComposing, setIsAiComposing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [memoryOpen, setMemoryOpen] = useState(false);
  const [savedMemory, setSavedMemory] = useState(initialMemory);
  const [memoryDraft, setMemoryDraft] = useState(initialMemory);
  const [isSavingMemory, setIsSavingMemory] = useState(false);
  const [memoryFeedback, setMemoryFeedback] = useState<string | null>(null);

  const [activeReplyNoteId, setActiveReplyNoteId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [isSendingReply, setIsSendingReply] = useState(false);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const deleteTimerRef = useRef<NodeJS.Timeout | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const memoryDirty = memoryDraft !== savedMemory;
  const memoryDirtyRef = useRef(memoryDirty);

  useEffect(() => {
    memoryDirtyRef.current = memoryDirty;
  }, [memoryDirty]);

  const syncEpochRef = useRef(0);

  const hasPending = useMemo(
    () =>
      notes.some(
        (n) =>
          n.status === "pending" ||
          n.replies.some((r) => r.status === "pending"),
      ),
    [notes],
  );

  const refreshBoard = useCallback(async () => {
    const startEpoch = syncEpochRef.current;
    try {
      const res = await fetch("/api/notes", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notes?: NoteEntry[];
        memory?: string;
      };
      if (syncEpochRef.current !== startEpoch) return;

      if (Array.isArray(data.notes)) {
        setNotes(data.notes);
      }
      if (typeof data.memory === "string") {
        setSavedMemory(data.memory);
        if (!memoryDirtyRef.current) {
          setMemoryDraft(data.memory);
        }
      }
    } catch {
      // 网络波动时静默跳过本次轮询
    }
  }, []);

  useEffect(() => {
    if (!hasPending) return;
    const timer = setInterval(() => {
      void refreshBoard();
    }, 2500);
    return () => clearInterval(timer);
  }, [hasPending, refreshBoard]);

  useEffect(() => {
    return () => {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    };
  }, []);

  async function handleCreateNote(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = newContent.trim();
    if (!trimmed || isSubmitting) return;

    setActionError(null);
    setIsSubmitting(true);
    syncEpochRef.current += 1;
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      const data = (await res.json()) as { note?: NoteEntry; error?: string };
      if (!res.ok || !data.note) {
        setActionError(data.error || "发送失败，请重试。");
        return;
      }
      setNotes((prev) => [data.note!, ...prev]);
      setNewContent("");
      if (composerRef.current) {
        composerRef.current.style.height = "auto";
      }
    } catch {
      setActionError("网络似乎断开了，请重试。");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAiCompose() {
    if (isAiComposing) return;
    setActionError(null);
    setIsAiComposing(true);
    syncEpochRef.current += 1;
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ai-compose" }),
      });
      const data = (await res.json()) as { note?: NoteEntry; error?: string };
      if (!res.ok || !data.note) {
        setActionError(data.error || "暂时没唤动，请重试。");
        return;
      }
      setNotes((prev) => [data.note!, ...prev]);
    } catch {
      setActionError("网络似乎断开了，请重试。");
    } finally {
      setIsAiComposing(false);
    }
  }

  async function handleSendReply(noteId: string) {
    const trimmed = replyContent.trim();
    if (!trimmed || isSendingReply) return;

    setActionError(null);
    setIsSendingReply(true);
    syncEpochRef.current += 1;
    try {
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      const data = (await res.json()) as { note?: NoteEntry; error?: string };
      if (!res.ok || !data.note) {
        setActionError(data.error || "接话失败，请重试。");
        return;
      }
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? data.note! : n)),
      );
      setReplyContent("");
      setActiveReplyNoteId(null);
    } catch {
      setActionError("网络似乎断开了，请重试。");
    } finally {
      setIsSendingReply(false);
    }
  }

  async function handleRetry(noteId: string, replyId?: string) {
    setActionError(null);
    syncEpochRef.current += 1;
    try {
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry", replyId }),
      });
      const data = (await res.json()) as {
        notes?: NoteEntry[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.notes)) {
        setActionError(data.error || "重试失败，请稍候。");
        return;
      }
      setNotes(data.notes);
    } catch {
      setActionError("网络似乎断开了，请重试。");
    }
  }

  function handleDeleteClick(noteId: string) {
    if (pendingDeleteId === noteId) {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
      setPendingDeleteId(null);
      syncEpochRef.current += 1;
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      void fetch(`/api/notes/${noteId}`, { method: "DELETE" }).catch(
        console.error,
      );
      return;
    }

    setPendingDeleteId(noteId);
    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    deleteTimerRef.current = setTimeout(() => {
      setPendingDeleteId(null);
    }, 3500);
  }

  async function handleSaveMemory() {
    if (isSavingMemory) return;
    setIsSavingMemory(true);
    setMemoryFeedback(null);
    try {
      const res = await fetch("/api/notes/memory", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memory: memoryDraft }),
      });
      const data = (await res.json()) as { memory?: string; error?: string };
      if (!res.ok || typeof data.memory !== "string") {
        setMemoryFeedback(data.error || "保存失败");
        return;
      }
      setSavedMemory(data.memory);
      setMemoryDraft(data.memory);
      setMemoryFeedback("已保存");
      setTimeout(() => setMemoryFeedback(null), 2200);
    } catch {
      setMemoryFeedback("网络异常");
    } finally {
      setIsSavingMemory(false);
    }
  }

  function openReplyFor(noteId: string) {
    if (activeReplyNoteId === noteId) {
      setActiveReplyNoteId(null);
      setReplyContent("");
      return;
    }
    setActiveReplyNoteId(noteId);
    setReplyContent("");
  }

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <SnowCanvas />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[720px] flex-col justify-between px-6 py-8 sm:px-14 sm:py-12">
        {/* 顶栏 */}
        <header className="fade-in flex items-center justify-between gap-2 border-b border-(--line-subtle) pb-4">
          <Wordmark />

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-4 whitespace-nowrap">
            {onReseal && (
              <button
                type="button"
                onClick={onReseal}
                className="text-safe-zone font-serif-cn text-[12px] tracking-[0.2em] text-(--fg-muted) transition-colors hover:text-[#a8382b] cursor-pointer"
                title="重新封印留笺"
              >
                缄封
              </button>
            )}
            <button
              type="button"
              onClick={() => setMemoryOpen((prev) => !prev)}
              aria-expanded={memoryOpen}
              className={`text-safe-zone font-serif-cn text-[12px] tracking-[0.2em] transition-colors cursor-pointer ${
                memoryOpen
                  ? "text-[#a8382b]"
                  : "text-(--fg-muted) hover:text-(--fg-ink)"
              }`}
            >
              记忆{memoryDirty ? "·" : ""}
            </button>
            <SeasonToggle />
          </div>
        </header>

        {/* 主体区域 */}
        <main className="my-10 flex-1 sm:my-12">
          {/* 可折叠长期记忆抽屉 */}
          {memoryOpen && (
            <section className="text-safe-zone fade-in mb-9 border-b border-(--line-subtle) pb-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="font-serif-cn text-xs leading-relaxed tracking-[0.06em] text-(--fg-muted)">
                  它的长期记忆（<code>memory.md</code>
                  ）。聊天达成共识时会自动补充，你也可以直接编辑。
                </p>
                {memoryFeedback && (
                  <span className="font-serif-cn text-xs tracking-[0.14em] text-[#a8382b]">
                    {memoryFeedback}
                  </span>
                )}
              </div>

              <textarea
                rows={9}
                value={memoryDraft}
                onChange={(e) => setMemoryDraft(e.target.value)}
                className="w-full resize-y rounded-[2px] border border-(--line-subtle) bg-transparent p-3 font-sans text-[16px] sm:text-[14px] leading-[1.7] text-(--fg-ink) outline-none focus:border-(--fg-ink)/35"
              />

              <div className="mt-3 flex items-center justify-end gap-3">
                {memoryDirty && (
                  <button
                    type="button"
                    onClick={() => setMemoryDraft(savedMemory)}
                    className="font-serif-cn text-xs tracking-[0.16em] text-(--fg-muted) transition-colors hover:text-(--fg-ink) cursor-pointer"
                  >
                    还原
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSavingMemory || !memoryDirty}
                  onClick={handleSaveMemory}
                  className="font-serif-cn text-xs tracking-[0.2em] px-4 py-1.5 border border-(--line-subtle) rounded-[2px] text-(--fg-ink) transition-colors hover:border-(--fg-ink)/45 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSavingMemory ? "保存中..." : "保存记忆"}
                </button>
              </div>
            </section>
          )}

          {/* 顶部新起一张纸条 */}
          <section className="text-safe-zone fade-in d1 mb-10 border-b border-(--line-subtle) pb-7">
            <form onSubmit={handleCreateNote}>
              <textarea
                ref={composerRef}
                rows={2}
                value={newContent}
                onChange={(e) => {
                  setNewContent(e.target.value);
                  autoResizeTextarea(e.target);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    void handleCreateNote();
                  }
                }}
                placeholder="留一张纸条，和它聊聊接下来的事..."
                className="w-full resize-none bg-transparent outline-none font-serif-cn text-[16px] sm:text-[17px] leading-[1.8] text-(--fg-ink) placeholder:text-(--fg-muted)/60"
              />

              {actionError && (
                <p className="mt-2 font-serif-cn text-xs text-[#a8382b]">
                  {actionError}
                </p>
              )}

              <div className="mt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={isAiComposing}
                  onClick={handleAiCompose}
                  className="font-serif-cn text-xs tracking-[0.18em] px-3.5 py-1.5 border border-[#a8382b]/45 rounded-[2px] text-[#a8382b]/90 transition-colors hover:border-[#a8382b] hover:text-[#a8382b] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isAiComposing ? "唤笔中..." : "唤它写一条"}
                </button>

                <button
                  type="submit"
                  disabled={!newContent.trim() || isSubmitting}
                  className="font-serif-cn text-xs tracking-[0.22em] px-4 py-1.5 border border-(--line-subtle) rounded-[2px] text-(--fg-muted) transition-colors hover:border-(--fg-ink)/45 hover:text-(--fg-ink) disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting ? "留存中..." : "留笺"}
                </button>
              </div>
            </form>
          </section>

          {/* 留笺列表 */}
          <section className="fade-in d2 space-y-10">
            {notes.length === 0 ? (
              <p className="text-safe-zone py-8 font-serif-cn text-sm text-(--fg-muted)">
                笺纸尚空，可随时起笔，或点一下「唤它写一条」。
              </p>
            ) : (
              notes.map((note) => {
                const isDeleting = pendingDeleteId === note.id;
                const isReplyOpen = activeReplyNoteId === note.id;

                return (
                  <article
                    key={note.id}
                    className="text-safe-zone group border-t first:border-t-0 border-(--line-subtle) pt-8 first:pt-0"
                  >
                    {/* 元信息与操作 */}
                    <div className="mb-3 flex items-center justify-between gap-3 font-serif-cn text-xs tracking-wider">
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            note.author === "ai"
                              ? "text-[#a8382b]/90 tracking-[0.16em]"
                              : "text-(--fg-muted) tracking-[0.16em]"
                          }
                        >
                          {note.author === "ai" ? "守笺" : "我"}
                        </span>
                        <span className="text-(--fg-muted)/40">·</span>
                        <time
                          dateTime={note.createdAt}
                          className="text-(--fg-muted)/75"
                        >
                          {formatDate(note.createdAt)}
                        </time>
                      </div>

                      <div className="flex items-center gap-3.5 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => openReplyFor(note.id)}
                          className="text-(--fg-muted) transition-colors hover:text-(--fg-ink) cursor-pointer"
                        >
                          {isReplyOpen ? "收起" : "接话"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(note.id)}
                          className={`transition-colors cursor-pointer ${
                            isDeleting
                              ? "text-[#a8382b] font-medium"
                              : "text-(--fg-muted) hover:text-(--fg-ink)"
                          }`}
                        >
                          {isDeleting ? "再点确认" : "删除"}
                        </button>
                      </div>
                    </div>

                    {/* 可选笺题 */}
                    {note.title && (
                      <h2 className="mb-2.5 font-serif-cn text-[18px] leading-snug tracking-[0.08em] text-(--fg-ink)">
                        {note.title}
                      </h2>
                    )}

                    {/* 主正文状态 */}
                    {note.status === "pending" ? (
                      <div className="inline-flex items-center gap-2 py-1 font-serif-cn text-[15px] text-(--fg-muted)">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#a8382b] animate-pulse" />
                        <span>正在提笔思量…</span>
                      </div>
                    ) : note.status === "error" ? (
                      <div className="flex flex-wrap items-center gap-3 py-1 font-serif-cn text-sm text-(--fg-muted)">
                        <span>{note.content || "这次没能写出来。"}</span>
                        <button
                          type="button"
                          onClick={() => void handleRetry(note.id)}
                          className="border border-[#a8382b]/45 px-2.5 py-0.5 text-xs tracking-[0.16em] text-[#a8382b] rounded-[2px] hover:border-[#a8382b] cursor-pointer"
                        >
                          重试
                        </button>
                      </div>
                    ) : (
                      <div className="whitespace-pre-wrap break-words font-serif-cn text-[15.5px] sm:text-[16px] leading-[1.85] text-(--fg-ink)/92">
                        {note.content}
                      </div>
                    )}

                    {note.artifactHtml && (
                      <ArtifactBox html={note.artifactHtml} />
                    )}

                    {/* 回复流 */}
                    {note.replies && note.replies.length > 0 && (
                      <div className="mt-5 space-y-5 border-l border-(--line-subtle) pl-4 sm:pl-5">
                        {note.replies.map((reply) => (
                          <div key={reply.id}>
                            <div className="mb-1.5 flex items-center gap-2 font-serif-cn text-xs tracking-wider">
                              <span
                                className={
                                  reply.author === "ai"
                                    ? "text-[#a8382b]/90 tracking-[0.14em]"
                                    : "text-(--fg-muted) tracking-[0.14em]"
                                }
                              >
                                {reply.author === "ai" ? "守笺" : "我"}
                              </span>
                              <span className="text-(--fg-muted)/40">·</span>
                              <time
                                dateTime={reply.createdAt}
                                className="text-(--fg-muted)/70"
                              >
                                {formatDate(reply.createdAt)}
                              </time>
                            </div>

                            {reply.status === "pending" ? (
                              <div className="inline-flex items-center gap-2 py-0.5 font-serif-cn text-[14.5px] text-(--fg-muted)">
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#a8382b] animate-pulse" />
                                <span>正在提笔回信…</span>
                              </div>
                            ) : reply.status === "error" ? (
                              <div className="flex flex-wrap items-center gap-3 py-0.5 font-serif-cn text-[14px] text-(--fg-muted)">
                                <span>
                                  {reply.content || "这次没有接上话。"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleRetry(note.id, reply.id)
                                  }
                                  className="border border-[#a8382b]/45 px-2.5 py-0.5 text-xs tracking-[0.16em] text-[#a8382b] rounded-[2px] hover:border-[#a8382b] cursor-pointer"
                                >
                                  重试
                                </button>
                              </div>
                            ) : (
                              <div className="whitespace-pre-wrap break-words font-serif-cn text-[14.5px] sm:text-[15px] leading-[1.8] text-(--fg-ink)/90">
                                {reply.content}
                              </div>
                            )}

                            {reply.artifactHtml && (
                              <ArtifactBox html={reply.artifactHtml} />
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 快捷接话入口或输入框 */}
                    {isReplyOpen ? (
                      <div className="mt-5 border-l border-(--line-subtle) pl-4 sm:pl-5">
                        <textarea
                          rows={2}
                          autoFocus
                          value={replyContent}
                          onChange={(e) => {
                            setReplyContent(e.target.value);
                            autoResizeTextarea(e.target);
                          }}
                          onKeyDown={(e) => {
                            if (
                              (e.metaKey || e.ctrlKey) &&
                              e.key === "Enter"
                            ) {
                              e.preventDefault();
                              void handleSendReply(note.id);
                            } else if (e.key === "Escape") {
                              setActiveReplyNoteId(null);
                            }
                          }}
                          placeholder="继续聊这件..."
                          className="w-full resize-none bg-transparent py-1 font-serif-cn text-[16px] sm:text-[15px] leading-[1.75] text-(--fg-ink) placeholder:text-(--fg-muted)/60 outline-none"
                        />
                        <div className="mt-2 flex items-center justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => setActiveReplyNoteId(null)}
                            className="font-serif-cn text-xs tracking-[0.16em] text-(--fg-muted) hover:text-(--fg-ink) cursor-pointer"
                          >
                            收起
                          </button>
                          <button
                            type="button"
                            disabled={!replyContent.trim() || isSendingReply}
                            onClick={() => void handleSendReply(note.id)}
                            className="font-serif-cn text-xs tracking-[0.18em] px-3.5 py-1 border border-(--line-subtle) rounded-[2px] text-(--fg-ink) hover:border-(--fg-ink)/45 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {isSendingReply ? "发送中..." : "发送"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      note.status !== "pending" && (
                        <div className="mt-3.5">
                          <button
                            type="button"
                            onClick={() => openReplyFor(note.id)}
                            className="font-serif-cn text-xs tracking-[0.18em] text-(--fg-muted)/75 transition-colors hover:text-[#a8382b] cursor-pointer"
                          >
                            接话
                          </button>
                        </div>
                      )
                    )}
                  </article>
                );
              })
            )}
          </section>
        </main>

        {/* 底栏 */}
        <footer className="fade-in pt-8 text-xs text-(--fg-muted)">
          <div className="flex items-center justify-between border-t border-(--line-subtle) pt-5 font-serif-cn tracking-[0.2em]">
            <span className="text-safe-zone">雪泥鸿爪</span>
            <Link
              href="/"
              className="text-safe-zone transition-colors hover:text-(--fg-ink)"
            >
              回望主页
            </Link>
            <span className="text-safe-zone">留笺待雪</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
