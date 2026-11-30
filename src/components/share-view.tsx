"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SealGateScreen } from "@/components/seal-gate-screen";
import { SubpageShell } from "@/components/subpage-shell";

type ShareTargetKind = "kb" | "todo";

function parseInitialShare(
  rawTitle: string,
  rawText: string,
  rawUrl: string,
): {
  title: string;
  url: string;
  note: string;
  defaultTarget: ShareTargetKind;
} {
  const combined = `${rawUrl} ${rawText}`.trim();
  const urlMatch = combined.match(/https?:\/\/[^\s]+/i);
  const extractedUrl = rawUrl.trim() || (urlMatch ? urlMatch[0] : "");

  let restText = rawText.trim();
  if (extractedUrl && restText.includes(extractedUrl)) {
    restText = restText.replace(extractedUrl, "").trim();
  }

  let title = rawTitle.trim();
  let note = "";
  if (!title && restText) {
    title = restText.slice(0, 120);
  } else if (restText) {
    note = restText;
  }

  return {
    title,
    url: extractedUrl,
    note,
    defaultTarget: extractedUrl ? "kb" : "todo",
  };
}

export function ShareView({
  initialTitle,
  initialText,
  initialUrl,
  kbAllowed: initialKbAllowed,
  todoAllowed: initialTodoAllowed,
}: {
  initialTitle: string;
  initialText: string;
  initialUrl: string;
  kbAllowed: boolean;
  todoAllowed: boolean;
}) {
  const router = useRouter();

  const parsed = useMemo(
    () => parseInitialShare(initialTitle, initialText, initialUrl),
    [initialTitle, initialText, initialUrl],
  );

  const [target, setTarget] = useState<ShareTargetKind>(parsed.defaultTarget);
  const [title, setTitle] = useState(parsed.title);
  const [url, setUrl] = useState(parsed.url);
  const [note, setNote] = useState(parsed.note);
  const [category, setCategory] = useState("随记");

  const [kbAllowed, setKbAllowed] = useState(initialKbAllowed);
  const [todoAllowed, setTodoAllowed] = useState(initialTodoAllowed);

  const [isSaving, setIsSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentAllowed = target === "kb" ? kbAllowed : todoAllowed;

  if (!currentAllowed) {
    return (
      <SealGateScreen
        ariaLabel={`点击输入口令以启封${target === "kb" ? "知识库" : "待办"}`}
        footerLabel="缄封"
        onUnlocked={() => {
          setKbAllowed(true);
          setTodoAllowed(true);
        }}
      />
    );
  }

  function resolveFallbackTitle(): string {
    const t = title.trim();
    if (t) return t;
    if (url.trim()) {
      try {
        return new URL(url.trim()).hostname;
      } catch {
        // ignore
      }
    }
    return "分享记录";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving) return;

    const finalTitle = resolveFallbackTitle();
    setIsSaving(true);
    setErrorMsg(null);
    setSavedToast(null);

    try {
      if (target === "kb") {
        const cleanUrl = url.trim();
        const res = await fetch("/api/kb", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: finalTitle,
            category: category.trim() || "随记",
            externalUrl: cleanUrl || undefined,
            summary: note.trim() || "",
            source: cleanUrl.includes("gemini.google.com") ? "gemini" : "manual",
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;

        if (!res.ok) {
          if (res.status === 403) {
            setKbAllowed(false);
            return;
          }
          setErrorMsg(data?.error || "保存失败，请重试。");
          return;
        }

        setSavedToast("已保存 ✓");
        setTimeout(() => {
          router.replace("/kb");
          router.refresh();
        }, 420);
      } else {
        const res = await fetch("/api/todo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: finalTitle,
            note: note.trim() || undefined,
            url: url.trim() || undefined,
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;

        if (!res.ok) {
          if (res.status === 403) {
            setTodoAllowed(false);
            return;
          }
          setErrorMsg(data?.error || "保存失败，请重试。");
          return;
        }

        setSavedToast("已保存 ✓");
        setTimeout(() => {
          router.replace("/todo");
          router.refresh();
        }, 420);
      }
    } catch {
      setErrorMsg("网络异常，请重试。");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <SubpageShell contentWidth="narrow" footerLabel="收录">
      <div className="text-safe-zone fade-in d1 mx-auto max-w-[520px]">
        {/* 目标切换：知识库 / 待办 */}
        <div className="mb-6 flex items-center gap-6 border-b border-(--line-subtle) pb-3 font-serif-cn text-sm tracking-[0.16em]">
          {(
            [
              { key: "kb", label: "存入知识库" },
              { key: "todo", label: "记进待办" },
            ] as const
          ).map((item) => {
            const active = target === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTarget(item.key);
                  setErrorMsg(null);
                }}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block font-serif-cn text-xs tracking-[0.18em] text-(--fg-muted)">
              标题
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="自动提取或手动填写标题"
              className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3.5 py-2 font-serif-cn text-[15px] text-(--fg-ink) outline-none placeholder:text-(--fg-muted)/55 focus:border-(--fg-ink)/45"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-serif-cn text-xs tracking-[0.18em] text-(--fg-muted)">
              链接
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3.5 py-2 font-mono text-xs text-(--fg-ink) outline-none placeholder:text-(--fg-muted)/55 focus:border-(--fg-ink)/45"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-serif-cn text-xs tracking-[0.18em] text-(--fg-muted)">
              {target === "kb" ? "简介（可选）" : "备注（可选）"}
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="补充一两句说明…"
              className="w-full resize-none rounded-[2px] border border-(--line-subtle) bg-transparent px-3.5 py-2 font-serif-cn text-sm leading-relaxed text-(--fg-ink) outline-none placeholder:text-(--fg-muted)/55 focus:border-(--fg-ink)/45"
            />
          </div>

          {target === "kb" && (
            <div>
              <label className="mb-1.5 block font-serif-cn text-xs tracking-[0.18em] text-(--fg-muted)">
                分类（可选）
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="默认：随记"
                className="w-full rounded-[2px] border border-(--line-subtle) bg-transparent px-3.5 py-2 font-serif-cn text-xs text-(--fg-ink) outline-none placeholder:text-(--fg-muted)/55 focus:border-(--fg-ink)/45"
              />
            </div>
          )}

          {errorMsg && (
            <p className="font-serif-cn text-xs text-[#a8382b]">{errorMsg}</p>
          )}
          {savedToast && (
            <p className="font-serif-cn text-xs tracking-[0.16em] text-[#a8382b]">
              {savedToast}
            </p>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="w-full cursor-pointer rounded-[2px] border border-[#a8382b]/60 py-2.5 font-serif-cn text-xs tracking-[0.28em] text-[#a8382b] transition-colors hover:border-[#a8382b] hover:bg-[#a8382b] hover:text-(--bg-paper) disabled:opacity-40"
            >
              {isSaving ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      </div>
    </SubpageShell>
  );
}
