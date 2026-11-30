"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SubpageShell } from "@/components/subpage-shell";
import type { KbEntryMeta } from "@/lib/kb/types";

const HIDDEN_FILLER_SUMMARIES = new Set([
  "关联外部原对话链接。",
  "暂无简介。",
]);

export function KbListView({ initialDocs }: { initialDocs: KbEntryMeta[] }) {
  const [docs, setDocs] = useState<KbEntryMeta[]>(initialDocs);
  const [activeCategory, setActiveCategory] = useState("全部");
  const [query, setQuery] = useState("");

  const [composerOpen, setComposerOpen] = useState(false);
  const [showBodyField, setShowBodyField] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newExternalUrl, setNewExternalUrl] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newBody, setNewBody] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pendingDeleteSlug, setPendingDeleteSlug] = useState<string | null>(
    null,
  );
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    };
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of docs) {
      const cat = d.category || "随记";
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
  }, [docs]);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((doc) => {
      if (activeCategory !== "全部" && doc.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const hay = `${doc.title} ${doc.summary} ${doc.category} ${doc.externalUrl || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [activeCategory, docs, query]);

  async function handleCreateDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/kb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          category: newCategory.trim() || "随记",
          externalUrl: newExternalUrl.trim() || undefined,
          summary: newSummary.trim() || "",
          body: newBody.trim() || undefined,
          source: newExternalUrl.includes("gemini.google.com")
            ? "gemini"
            : "manual",
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        doc?: KbEntryMeta;
        error?: string;
      } | null;

      if (!res.ok || !data?.doc) {
        setErrorMsg(data?.error || "收录失败，请重试。");
        return;
      }

      setDocs((prev) => [data.doc!, ...prev]);
      setNewTitle("");
      setNewExternalUrl("");
      setNewSummary("");
      setNewCategory("");
      setNewBody("");
      setShowBodyField(false);
      setComposerOpen(false);
    } catch {
      setErrorMsg("网络异常，请重试。");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteClick(slug: string) {
    if (pendingDeleteSlug !== slug) {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
      setPendingDeleteSlug(slug);
      deleteTimerRef.current = setTimeout(() => {
        setPendingDeleteSlug(null);
      }, 3500);
      return;
    }

    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    setPendingDeleteSlug(null);

    try {
      const res = await fetch(`/api/kb/${slug}`, { method: "DELETE" });
      if (res.ok) {
        setDocs((prev) => prev.filter((d) => d.slug !== slug));
      } else {
        setErrorMsg("删除失败，请重试。");
      }
    } catch {
      setErrorMsg("网络异常，删除失败。");
    }
  }

  return (
    <SubpageShell contentWidth="wide" footerLabel="知识库">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
        {/* 左侧分类目录 */}
        <aside className="text-safe-zone fade-in d1 md:col-span-3 md:border-r md:border-(--line-subtle) md:pr-5">
          <div className="mb-3 font-serif-cn text-xs tracking-[0.22em] text-(--fg-muted)">
            分类
          </div>
          <nav className="flex flex-wrap gap-1.5 font-serif-cn text-sm md:flex-col">
            <button
              type="button"
              onClick={() => setActiveCategory("全部")}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-[2px] px-2.5 py-1.5 text-left transition-colors ${
                activeCategory === "全部"
                  ? "bg-(--bg-card) text-[#a8382b]"
                  : "text-(--fg-ink)/85 hover:text-(--fg-ink)"
              }`}
            >
              <span>全部</span>
              <span className="text-xs text-(--fg-muted)">{docs.length}</span>
            </button>

            {categories.map((cat) => {
              const active = activeCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setActiveCategory(cat.name)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-[2px] px-2.5 py-1.5 text-left transition-colors ${
                    active
                      ? "bg-(--bg-card) text-[#a8382b]"
                      : "text-(--fg-ink)/85 hover:text-(--fg-ink)"
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="text-xs text-(--fg-muted)">{cat.count}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* 右侧搜索 + 收录 + 极简列表 */}
        <section className="text-safe-zone fade-in d2 md:col-span-9">
          <div className="flex flex-col gap-3 border-b border-(--line-subtle) pb-4 sm:flex-row sm:items-center">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜标题、简介、链接…"
              className="flex-1 rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-serif-cn text-xs tracking-wider text-(--fg-ink) outline-none placeholder:text-(--fg-muted)/60 focus:border-(--fg-ink)/40"
            />
            <button
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="shrink-0 cursor-pointer rounded-[2px] border border-[#a8382b]/50 px-3.5 py-1.5 font-serif-cn text-xs tracking-[0.18em] text-[#a8382b] transition-colors hover:border-[#a8382b]"
            >
              {composerOpen ? "收起" : "+ 收录"}
            </button>
          </div>

          {composerOpen && (
            <form
              onSubmit={handleCreateDoc}
              className="mt-4 space-y-2.5 rounded-[2px] border border-(--line-subtle) bg-(--bg-card) p-4"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="标题"
                  className="rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-serif-cn text-sm text-(--fg-ink) outline-none focus:border-(--fg-ink)/40 sm:col-span-2"
                />
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="分类（可选）"
                  className="rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-serif-cn text-xs text-(--fg-ink) outline-none focus:border-(--fg-ink)/40"
                />
              </div>

              <input
                type="text"
                value={newExternalUrl}
                onChange={(e) => setNewExternalUrl(e.target.value)}
                placeholder="链接（贴入后列表直接点击跳转）"
                className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-mono text-xs text-(--fg-ink) outline-none placeholder:font-serif-cn focus:border-(--fg-ink)/40"
              />

              <input
                type="text"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="简介（可选）"
                className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-serif-cn text-xs text-(--fg-ink) outline-none focus:border-(--fg-ink)/40"
              />

              {showBodyField && (
                <textarea
                  rows={5}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="正文笔记（可选）…"
                  className="w-full resize-y rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-2 font-serif-cn text-sm leading-relaxed text-(--fg-ink) outline-none focus:border-(--fg-ink)/40"
                />
              )}

              {errorMsg && (
                <p className="font-serif-cn text-xs text-[#a8382b]">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 font-serif-cn text-xs">
                <button
                  type="button"
                  onClick={() => setShowBodyField((prev) => !prev)}
                  className="cursor-pointer text-(--fg-muted) hover:text-(--fg-ink)"
                >
                  {showBodyField ? "收起正文" : "+ 附正文（可选）"}
                </button>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="cursor-pointer rounded-[2px] border border-(--line-subtle) px-3 py-1 text-(--fg-muted) hover:text-(--fg-ink)"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={!newTitle.trim() || isSaving}
                    className="cursor-pointer rounded-[2px] border border-[#a8382b]/55 px-3.5 py-1 tracking-[0.16em] text-[#a8382b] hover:border-[#a8382b] disabled:opacity-35"
                  >
                    {isSaving ? "保存中..." : "保存"}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* 极简条目：标题 + 简介 + 直接可点链接 */}
          <div className="divide-y divide-(--line-subtle)">
            {filteredDocs.length === 0 ? (
              <p className="py-12 font-serif-cn text-sm tracking-[0.1em] text-(--fg-muted)">
                {docs.length === 0 ? "暂无记录。" : "没有匹配的条目。"}
              </p>
            ) : (
              filteredDocs.map((doc) => {
                const isDeleting = pendingDeleteSlug === doc.slug;
                const cleanSummary =
                  doc.summary && !HIDDEN_FILLER_SUMMARIES.has(doc.summary.trim())
                    ? doc.summary.trim()
                    : "";
                const localUrl = `https://amoter1.com/kb/${doc.slug}`;

                return (
                  <article key={doc.slug} className="group py-4">
                    <div className="flex items-baseline justify-between gap-4">
                      <h2 className="min-w-0 font-serif-cn text-[16.5px] leading-snug tracking-[0.04em] text-(--fg-ink)">
                        {doc.externalUrl ? (
                          <a
                            href={doc.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="transition-opacity hover:opacity-75"
                          >
                            {doc.title}
                          </a>
                        ) : (
                          <Link
                            href={`/kb/${doc.slug}`}
                            className="transition-opacity hover:opacity-75"
                          >
                            {doc.title}
                          </Link>
                        )}
                      </h2>

                      <div className="flex shrink-0 items-center gap-3 font-serif-cn text-xs sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <Link
                          href={`/kb/${doc.slug}`}
                          className="text-(--fg-muted) hover:text-(--fg-ink)"
                        >
                          详
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleDeleteClick(doc.slug)}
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

                    {cleanSummary && (
                      <p className="mt-1.5 break-words font-serif-cn text-[14px] leading-[1.75] text-(--fg-muted)">
                        {cleanSummary}
                      </p>
                    )}

                    <div className="mt-2 truncate font-mono text-xs">
                      {doc.externalUrl ? (
                        <a
                          href={doc.externalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#a8382b]/90 underline decoration-[#a8382b]/35 underline-offset-4 transition-colors hover:text-[#a8382b] hover:decoration-[#a8382b]"
                        >
                          {doc.externalUrl}
                        </a>
                      ) : (
                        <Link
                          href={`/kb/${doc.slug}`}
                          className="text-[#a8382b]/90 underline decoration-[#a8382b]/35 underline-offset-4 transition-colors hover:text-[#a8382b] hover:decoration-[#a8382b]"
                        >
                          {localUrl}
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </SubpageShell>
  );
}
