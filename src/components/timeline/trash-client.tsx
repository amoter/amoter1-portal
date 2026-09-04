"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatTimelineTime } from "./content";
import { EmptyState } from "@/components/common/empty-state";
import { IconButton, RestoreIcon, TrashIcon } from "@/components/common/icons";

type TrashData = {
  posts: Array<{ id: string; body: string; publishedAt: string; deletedAt: string }>;
  replies: Array<{
    id: string;
    postId: string;
    body: string;
    publishedAt: string;
    deletedAt: string;
    parentBody: string;
  }>;
};

async function mutate(url: string, method: "POST" | "DELETE", action?: string) {
  const response = await fetch(url, {
    method,
    headers: action ? { "Content-Type": "application/json" } : undefined,
    body: action ? JSON.stringify({ action }) : undefined,
  });
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "操作失败。");
}

export function TrashClient({ data }: { data: TrashData }) {
  const router = useRouter();
  const [items, setItems] = useState(data);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function run(id: string, kind: "posts" | "replies", operation: "restore" | "purge") {
    if (operation === "purge" && !window.confirm("永久删除后无法恢复，确定继续吗？")) return;
    setBusyId(id);
    setError("");
    try {
      await mutate(
        `/api/${kind}/${id}`,
        operation === "purge" ? "DELETE" : "POST",
        operation === "restore" ? "restore" : undefined,
      );
      setItems((current) =>
        kind === "posts"
          ? {
              ...current,
              posts: current.posts.filter((item) => item.id !== id),
            }
          : {
              ...current,
              replies: current.replies.filter((item) => item.id !== id),
            },
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败。");
    } finally {
      setBusyId("");
    }
  }

  const empty = !items.posts.length && !items.replies.length;
  return (
    <>
      {empty && <EmptyState title="回收站是空的" description="移除的帖子和回复会出现在这里。" />}
      {items.posts.length > 0 && (
        <section className="trash-section">
          <h2>帖子</h2>
          {items.posts.map((post) => (
            <article className="trash-card" key={post.id}>
              <div>
                <p>{post.body || "[图片帖子]"}</p>
                <span>
                  发布于 {formatTimelineTime(post.publishedAt)} · 删除于{" "}
                  {formatTimelineTime(post.deletedAt)}
                </span>
                <small>恢复帖子时，它未被单独删除的回复也会回来。</small>
              </div>
              <div className="trash-actions">
                <IconButton
                  label="恢复帖子"
                  onClick={() => void run(post.id, "posts", "restore")}
                  disabled={busyId === post.id}
                >
                  <RestoreIcon />
                </IconButton>
                <IconButton
                  className="danger"
                  label="永久删除帖子"
                  onClick={() => void run(post.id, "posts", "purge")}
                  disabled={busyId === post.id}
                >
                  <TrashIcon />
                </IconButton>
              </div>
            </article>
          ))}
        </section>
      )}
      {items.replies.length > 0 && (
        <section className="trash-section">
          <h2>单独删除的回复</h2>
          {items.replies.map((reply) => (
            <article className="trash-card" key={reply.id}>
              <div>
                <p>{reply.body || "[图片回复]"}</p>
                <span>原帖：{reply.parentBody.slice(0, 60) || "[图片帖子]"}</span>
              </div>
              <div className="trash-actions">
                <IconButton
                  label="恢复回复"
                  onClick={() => void run(reply.id, "replies", "restore")}
                  disabled={busyId === reply.id}
                >
                  <RestoreIcon />
                </IconButton>
                <IconButton
                  className="danger"
                  label="永久删除回复"
                  onClick={() => void run(reply.id, "replies", "purge")}
                  disabled={busyId === reply.id}
                >
                  <TrashIcon />
                </IconButton>
              </div>
            </article>
          ))}
        </section>
      )}
      {error && <p className="inline-error centered">{error}</p>}
    </>
  );
}
