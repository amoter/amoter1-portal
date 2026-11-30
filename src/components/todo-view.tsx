"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SubpageShell } from "@/components/subpage-shell";
import type { TodoItem } from "@/lib/todo/types";

type TodoTab = "open" | "done" | "all";

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${m}.${day}`;
  } catch {
    return "";
  }
}

function resolveLinkDisplay(url: string, customLabel?: string): {
  label: string;
  internalHref: string | null;
  isKb: boolean;
} {
  let internalHref: string | null = null;
  let isKb = false;

  if (url.startsWith("/")) {
    internalHref = url;
    isKb = url.startsWith("/kb");
  } else {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase();
      if (host === "amoter1.com" || host === "www.amoter1.com") {
        internalHref = `${parsed.pathname}${parsed.search}${parsed.hash}`;
        isKb = parsed.pathname.startsWith("/kb");
      }
    } catch {
      // ignore invalid URL
    }
  }

  if (customLabel) {
    return { label: customLabel, internalHref, isKb };
  }
  if (isKb) {
    return { label: "看知识库 ↗", internalHref, isKb: true };
  }
  if (url.includes("gemini.google.com")) {
    return { label: "看 Gemini ↗", internalHref: null, isKb: false };
  }
  return { label: "打开链接 ↗", internalHref, isKb: false };
}

export function TodoView({
  initialTodos,
}: {
  initialTodos: TodoItem[];
}) {
  const [todos, setTodos] = useState<TodoItem[]>(initialTodos);
  const [tab, setTab] = useState<TodoTab>("open");

  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [url, setUrl] = useState("");
  const [showExtra, setShowExtra] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    };
  }, []);

  const openCount = useMemo(
    () => todos.filter((t) => !t.done).length,
    [todos],
  );
  const doneCount = useMemo(
    () => todos.filter((t) => t.done).length,
    [todos],
  );

  const visibleTodos = useMemo(() => {
    const list = todos.filter((t) => {
      if (tab === "open") return !t.done;
      if (tab === "done") return t.done;
      return true;
    });
    return [...list].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [tab, todos]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || isSubmitting) return;

    setErrorMsg(null);
    setIsSubmitting(true);

    const payload = {
      title: trimmedTitle,
      note: note.trim() || undefined,
      url: url.trim() || undefined,
    };

    const tempId = `temp-${Date.now()}`;
    const optimistic: TodoItem = {
      id: tempId,
      title: payload.title,
      note: payload.note,
      url: payload.url,
      done: false,
      createdAt: new Date().toISOString(),
    };

    setTodos((prev) => [optimistic, ...prev]);
    setTitle("");
    setNote("");
    setUrl("");
    setShowExtra(false);
    if (tab === "done") setTab("open");

    try {
      const res = await fetch("/api/todo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        todo?: TodoItem;
        error?: string;
      } | null;

      if (!res.ok || !data?.todo) {
        setTodos((prev) => prev.filter((t) => t.id !== tempId));
        setTitle(payload.title);
        setNote(payload.note || "");
        setUrl(payload.url || "");
        if (payload.note || payload.url) setShowExtra(true);
        setErrorMsg(data?.error || "保存失败，请重试。");
        return;
      }

      setTodos((prev) =>
        prev.map((t) => (t.id === tempId ? data.todo! : t)),
      );
    } catch {
      setTodos((prev) => prev.filter((t) => t.id !== tempId));
      setTitle(payload.title);
      setErrorMsg("网络异常，请重试。");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleDone(item: TodoItem) {
    if (item.id.startsWith("temp-")) return;
    const nextDone = !item.done;
    setErrorMsg(null);

    setTodos((prev) =>
      prev.map((t) =>
        t.id === item.id
          ? {
              ...t,
              done: nextDone,
              completedAt: nextDone ? new Date().toISOString() : undefined,
            }
          : t,
      ),
    );

    try {
      const res = await fetch(`/api/todo/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: nextDone }),
      });
      const data = (await res.json().catch(() => null)) as {
        todo?: TodoItem;
        error?: string;
      } | null;

      if (!res.ok || !data?.todo) {
        setTodos((prev) => prev.map((t) => (t.id === item.id ? item : t)));
        setErrorMsg(data?.error || "更新状态失败。");
        return;
      }
      setTodos((prev) =>
        prev.map((t) => (t.id === item.id ? data.todo! : t)),
      );
    } catch {
      setTodos((prev) => prev.map((t) => (t.id === item.id ? item : t)));
      setErrorMsg("网络异常，请重试。");
    }
  }

  function startEdit(item: TodoItem) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditNote(item.note || "");
    setEditUrl(item.url || "");
    setErrorMsg(null);
  }

  async function handleSaveEdit(id: string) {
    const trimmed = editTitle.trim();
    if (!trimmed || isSavingEdit) return;
    setIsSavingEdit(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/todo/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmed,
          note: editNote.trim() ? editNote.trim() : null,
          url: editUrl.trim() ? editUrl.trim() : null,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        todo?: TodoItem;
        error?: string;
      } | null;

      if (!res.ok || !data?.todo) {
        setErrorMsg(data?.error || "修改失败，请重试。");
        return;
      }

      setTodos((prev) => prev.map((t) => (t.id === id ? data.todo! : t)));
      setEditingId(null);
    } catch {
      setErrorMsg("网络异常，请重试。");
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleDeleteClick(id: string) {
    if (pendingDeleteId !== id) {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
      setPendingDeleteId(id);
      deleteTimerRef.current = setTimeout(() => {
        setPendingDeleteId(null);
      }, 3500);
      return;
    }

    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    setPendingDeleteId(null);

    try {
      const res = await fetch(`/api/todo/${id}`, { method: "DELETE" });
      if (res.ok) {
        setTodos((prev) => prev.filter((t) => t.id !== id));
      } else {
        setErrorMsg("删除失败，请重试。");
      }
    } catch {
      setErrorMsg("网络异常，删除失败。");
    }
  }

  return (
    <SubpageShell contentWidth="narrow" footerLabel="待办">
      {/* 随手记输入框 */}
      <section className="text-safe-zone fade-in d1 border-b border-(--line-subtle) pb-6">
        <form onSubmit={handleCreate}>
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="随手记一件想做的事（日常想法或聊天挖坑）…"
              className="flex-1 rounded-[2px] border border-(--line-subtle) bg-transparent px-3.5 py-2 font-serif-cn text-[15.5px] text-(--fg-ink) outline-none transition-colors placeholder:text-(--fg-muted)/60 focus:border-(--fg-ink)/40"
            />
            <button
              type="submit"
              disabled={!title.trim() || isSubmitting}
              className="shrink-0 cursor-pointer rounded-[2px] border border-[#a8382b]/55 px-4 py-2 font-serif-cn text-xs tracking-[0.2em] text-[#a8382b] transition-colors hover:border-[#a8382b] disabled:cursor-not-allowed disabled:opacity-35"
            >
              {isSubmitting ? "记存中..." : "记下"}
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowExtra((prev) => !prev)}
              className="cursor-pointer font-serif-cn text-xs tracking-[0.1em] text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
            >
              {showExtra ? "收起附注" : "+ 附一句备注或挂链接（可选）"}
            </button>
          </div>

          {showExtra && (
            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="备注说明（可选）"
                className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-serif-cn text-xs text-(--fg-ink) outline-none placeholder:text-(--fg-muted)/60 focus:border-(--fg-ink)/35"
              />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="关联链接（可选：如 /kb/xxx、https://amoter1.com/kb/... 或 Gemini 链接）"
                className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-mono text-xs text-(--fg-ink) outline-none placeholder:font-serif-cn placeholder:text-(--fg-muted)/60 focus:border-(--fg-ink)/35"
              />
            </div>
          )}

          {errorMsg && (
            <p className="mt-2.5 font-serif-cn text-xs text-[#a8382b]">
              {errorMsg}
            </p>
          )}
        </form>
      </section>

      {/* 筛选标签 */}
      <div className="text-safe-zone fade-in d1 flex items-center gap-6 pt-6 pb-3 font-serif-cn text-xs tracking-[0.16em] sm:text-sm">
        {(
          [
            { key: "open", label: `待办 (${openCount})` },
            { key: "done", label: `已完成 (${doneCount})` },
            { key: "all", label: `全部 (${todos.length})` },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`cursor-pointer pb-1 transition-colors ${
                active
                  ? "border-b border-[#a8382b] text-(--fg-ink)"
                  : "text-(--fg-muted) hover:text-(--fg-ink)"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 待办列表 */}
      <section className="text-safe-zone fade-in d2 divide-y divide-(--line-subtle)">
        {visibleTodos.length === 0 ? (
          <p className="py-12 font-serif-cn text-sm tracking-[0.1em] text-(--fg-muted)">
            {tab === "open"
              ? "眼前暂无待办，清闲正好。"
              : tab === "done"
                ? "还没有已完成事项。"
                : "待办尚空，可随时起笔记下。"}
          </p>
        ) : (
          visibleTodos.map((item) => {
            const isEditing = editingId === item.id;
            const isDeleting = pendingDeleteId === item.id;
            const linkInfo = item.url
              ? resolveLinkDisplay(item.url, item.linkLabel)
              : null;

            if (isEditing) {
              return (
                <div key={item.id} className="space-y-2.5 py-4">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-serif-cn text-sm text-(--fg-ink) outline-none focus:border-(--fg-ink)/40"
                  />
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="备注（留空即清除）"
                    className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-serif-cn text-xs text-(--fg-ink) outline-none focus:border-(--fg-ink)/35"
                  />
                  <input
                    type="text"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    placeholder="关联链接（留空即清除）"
                    className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-mono text-xs text-(--fg-ink) outline-none focus:border-(--fg-ink)/35"
                  />
                  <div className="flex justify-end gap-2.5 font-serif-cn text-xs">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="cursor-pointer rounded-[2px] border border-(--line-subtle) px-3 py-1 text-(--fg-muted) hover:text-(--fg-ink)"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      disabled={isSavingEdit || !editTitle.trim()}
                      onClick={() => void handleSaveEdit(item.id)}
                      className="cursor-pointer rounded-[2px] border border-[#a8382b]/55 px-3 py-1 text-[#a8382b] hover:border-[#a8382b] disabled:opacity-35"
                    >
                      {isSavingEdit ? "保存中..." : "保存"}
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                className={`group flex items-start justify-between gap-4 py-4 transition-opacity ${
                  item.done ? "opacity-55" : ""
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <button
                    type="button"
                    aria-label={item.done ? "标记为未完成" : "标记为已完成"}
                    onClick={() => void handleToggleDone(item)}
                    className={`mt-1 flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[2px] border text-[11px] transition-colors ${
                      item.done
                        ? "border-[#a8382b] text-[#a8382b]"
                        : "border-(--fg-muted)/45 text-transparent hover:border-(--fg-ink)"
                    }`}
                  >
                    {item.done ? "✓" : ""}
                  </button>

                  <div className="min-w-0">
                    <div
                      className={`break-words font-serif-cn text-[15.5px] leading-snug tracking-[0.04em] text-(--fg-ink) sm:text-[16px] ${
                        item.done ? "line-through" : ""
                      }`}
                    >
                      {item.title}
                    </div>
                    {item.note && (
                      <p className="mt-1 break-words font-serif-cn text-[13.5px] leading-relaxed text-(--fg-muted)">
                        {item.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5 font-serif-cn text-xs sm:flex-row sm:items-center sm:gap-3">
                  {linkInfo &&
                    (linkInfo.internalHref ? (
                      <Link
                        href={linkInfo.internalHref}
                        className={`rounded-[2px] border px-2 py-0.5 tracking-wider transition-opacity hover:opacity-80 ${
                          linkInfo.isKb
                            ? "border-[#a8382b]/50 text-[#a8382b]"
                            : "border-(--line-subtle) text-(--fg-ink)"
                        }`}
                      >
                        {linkInfo.label}
                      </Link>
                    ) : (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-[2px] border border-(--line-subtle) px-2 py-0.5 tracking-wider text-(--fg-ink) transition-colors hover:border-(--fg-ink)/45"
                      >
                        {linkInfo.label}
                      </a>
                    ))}

                  <div className="flex items-center gap-2.5">
                    <span className="tabular-nums text-(--fg-muted)/60">
                      {formatShortDate(item.createdAt)}
                    </span>
                    <div className="flex items-center gap-2 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="cursor-pointer text-(--fg-muted) hover:text-(--fg-ink)"
                      >
                        改
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteClick(item.id)}
                        className={`cursor-pointer ${
                          isDeleting
                            ? "font-medium text-[#a8382b]"
                            : "text-(--fg-muted) hover:text-(--fg-ink)"
                        }`}
                      >
                        {isDeleting ? "确认删" : "删"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>
    </SubpageShell>
  );
}
