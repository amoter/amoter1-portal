"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KbMarkdown } from "@/components/kb-markdown";
import { SubpageShell } from "@/components/subpage-shell";
import type { KbEntry } from "@/lib/kb/types";

const HIDDEN_FILLER_SUMMARIES = new Set([
  "关联外部原对话链接。",
  "暂无简介。",
]);

export function KbDetailView({ initialDoc }: { initialDoc: KbEntry }) {
  const router = useRouter();
  const [doc, setDoc] = useState<KbEntry>(initialDoc);

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(doc.title);
  const [editCategory, setEditCategory] = useState(doc.category);
  const [editSummary, setEditSummary] = useState(doc.summary);
  const [editExternalUrl, setEditExternalUrl] = useState(doc.externalUrl || "");
  const [editBody, setEditBody] = useState(doc.body);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    };
  }, []);

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTitle.trim() || isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/kb/${doc.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          category: editCategory.trim() || "随记",
          summary: editSummary.trim(),
          externalUrl: editExternalUrl.trim() ? editExternalUrl.trim() : null,
          body: editBody,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        doc?: KbEntry;
        error?: string;
      } | null;

      if (!res.ok || !data?.doc) {
        setErrorMsg(data?.error || "保存失败，请重试。");
        return;
      }

      setDoc(data.doc);
      setIsEditing(false);
    } catch {
      setErrorMsg("网络异常，请重试。");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteClick() {
    if (!confirmDelete) {
      if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
      setConfirmDelete(true);
      deleteTimerRef.current = setTimeout(() => setConfirmDelete(false), 3500);
      return;
    }

    if (deleteTimerRef.current) clearTimeout(deleteTimerRef.current);
    try {
      const res = await fetch(`/api/kb/${doc.slug}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/kb");
        router.refresh();
      } else {
        setErrorMsg("删除失败，请重试。");
      }
    } catch {
      setErrorMsg("网络异常，删除失败。");
    }
  }

  const cleanSummary =
    doc.summary && !HIDDEN_FILLER_SUMMARIES.has(doc.summary.trim())
      ? doc.summary.trim()
      : "";

  return (
    <SubpageShell contentWidth="narrow" footerLabel="知识库">
      <div className="text-safe-zone fade-in d1 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-(--line-subtle) pb-4 font-serif-cn text-xs">
        <Link
          href="/kb"
          className="tracking-[0.14em] text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
        >
          ← 返回知识库
        </Link>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              setEditTitle(doc.title);
              setEditCategory(doc.category);
              setEditSummary(cleanSummary);
              setEditExternalUrl(doc.externalUrl || "");
              setEditBody(doc.body);
              setIsEditing((prev) => !prev);
            }}
            className="cursor-pointer text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
          >
            {isEditing ? "取消" : "编辑"}
          </button>
          <button
            type="button"
            onClick={() => void handleDeleteClick()}
            className={`cursor-pointer transition-colors ${
              confirmDelete
                ? "font-medium text-[#a8382b]"
                : "text-(--fg-muted) hover:text-(--fg-ink)"
            }`}
          >
            {confirmDelete ? "确认删除" : "删除"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="mb-4 font-serif-cn text-xs text-[#a8382b]">{errorMsg}</p>
      )}

      {isEditing ? (
        <form onSubmit={handleSaveEdit} className="text-safe-zone space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-2 font-serif-cn text-base text-(--fg-ink) outline-none focus:border-(--fg-ink)/40 sm:col-span-2"
            />
            <input
              type="text"
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              placeholder="分类"
              className="rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-2 font-serif-cn text-xs text-(--fg-ink) outline-none focus:border-(--fg-ink)/40"
            />
          </div>

          <input
            type="text"
            value={editExternalUrl}
            onChange={(e) => setEditExternalUrl(e.target.value)}
            placeholder="链接（可选）"
            className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-mono text-xs text-(--fg-ink) outline-none focus:border-(--fg-ink)/40"
          />

          <input
            type="text"
            value={editSummary}
            onChange={(e) => setEditSummary(e.target.value)}
            placeholder="简介（可选）"
            className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3 py-1.5 font-serif-cn text-xs text-(--fg-ink) outline-none focus:border-(--fg-ink)/40"
          />

          <textarea
            rows={12}
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            placeholder="正文（可选）"
            className="w-full resize-y rounded-[2px] border border-(--line-subtle) bg-transparent p-3 font-mono text-[13.5px] leading-[1.75] text-(--fg-ink) outline-none focus:border-(--fg-ink)/40"
          />

          <div className="flex justify-end gap-3 font-serif-cn text-xs">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="cursor-pointer rounded-[2px] border border-(--line-subtle) px-3.5 py-1.5 text-(--fg-muted) hover:text-(--fg-ink)"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!editTitle.trim() || isSaving}
              className="cursor-pointer rounded-[2px] border border-[#a8382b]/55 px-4 py-1.5 tracking-[0.18em] text-[#a8382b] hover:border-[#a8382b] disabled:opacity-35"
            >
              {isSaving ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      ) : (
        <article className="text-safe-zone fade-in d2 space-y-5">
          <h1 className="font-serif-cn text-[22px] leading-snug tracking-[0.05em] text-(--fg-ink)">
            {doc.title}
          </h1>

          {cleanSummary && (
            <p className="font-serif-cn text-[14.5px] leading-[1.85] text-(--fg-muted)">
              {cleanSummary}
            </p>
          )}

          {doc.externalUrl && (
            <div className="break-all font-mono text-xs">
              <a
                href={doc.externalUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#a8382b] underline decoration-[#a8382b]/45 underline-offset-4 hover:decoration-[#a8382b]"
              >
                {doc.externalUrl}
              </a>
            </div>
          )}

          {doc.body.trim() && (
            <div className="border-t border-(--line-subtle) pt-5">
              <KbMarkdown content={doc.body} />
            </div>
          )}
        </article>
      )}
    </SubpageShell>
  );
}
