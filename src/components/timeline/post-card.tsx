"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, type DragEventHandler } from "react";
import { EditIcon, IconButton, ReplyIcon, ThreadIcon, TrashIcon } from "@/components/icons";
import type { TimelinePost, TimelineReply } from "@/lib/timeline/types";
import { Composer } from "./composer";
import { formatTimelineTime, ImageGrid, TextWithLinks, wasEdited } from "./content";

async function actionRequest(url: string, action: string) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "操作失败。" );
}

export function ReplyItem({ reply, userId, onChanged }: { reply: TimelineReply; userId: string; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (editing) {
    return (
      <div className="reply-item">
        <Composer
          kind="reply"
          userId={userId}
          postId={reply.postId}
          resourceId={reply.id}
          initialBody={reply.body}
          initialImages={reply.image ? [reply.image] : []}
          editing
          onDone={() => { setEditing(false); onChanged(); }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }
  async function trash() {
    setBusy(true);
    setError("");
    try {
      await actionRequest(`/api/replies/${reply.id}`, "trash");
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败。" );
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="reply-item">
      <div className="reply-line" aria-hidden="true" />
      <div className="reply-content">
        <div className="item-meta">
          <time dateTime={reply.publishedAt}>{formatTimelineTime(reply.publishedAt)}</time>
          {wasEdited(reply.publishedAt, reply.updatedAt) && <span>已编辑</span>}
        </div>
        <TextWithLinks text={reply.body} />
        {reply.image && <ImageGrid images={[reply.image]} compact />}
        <div className="item-actions">
          <IconButton label="编辑回复" onClick={() => setEditing(true)}><EditIcon /></IconButton>
          <IconButton label="将回复移入回收站" onClick={() => void trash()} disabled={busy}><TrashIcon /></IconButton>
        </div>
        {error && <p className="inline-error">{error}</p>}
      </div>
    </article>
  );
}

export function PostCard({
  post,
  userId,
  onChanged,
  showQuickReply = true,
  detail = false,
  draggable = false,
  dragging = false,
  onDragStart,
  onDragEnd,
}: {
  post: TimelinePost;
  userId: string;
  onChanged: () => void;
  showQuickReply?: boolean;
  detail?: boolean;
  draggable?: boolean;
  dragging?: boolean;
  onDragStart?: DragEventHandler<HTMLElement>;
  onDragEnd?: DragEventHandler<HTMLElement>;
}) {
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function trash() {
    setBusy(true);
    setError("");
    try {
      await actionRequest(`/api/posts/${post.id}`, "trash");
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败。" );
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <article className="post-card">
        <Composer
          kind="post"
          userId={userId}
          resourceId={post.id}
          initialBody={post.body}
          initialImages={post.images}
          editing
          onDone={() => { setEditing(false); onChanged(); }}
          onCancel={() => setEditing(false)}
        />
      </article>
    );
  }

  return (
    <article className={`post-card${detail ? " post-detail" : ""}${dragging ? " is-dragging" : ""}`} draggable={draggable} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <header className="post-meta-row">
        <div className="avatar" aria-hidden="true"><Image src="/avatar.jpg" alt="" width={40} height={40} /></div>
        <div>
          <strong>amoter</strong>
          <div className="item-meta">
            <time dateTime={post.publishedAt}>{formatTimelineTime(post.publishedAt)}</time>
            {wasEdited(post.publishedAt, post.updatedAt) && <span>已编辑</span>}
          </div>
        </div>
      </header>
      <TextWithLinks text={post.body} />
      <ImageGrid images={post.images} />
      <div className="post-actions">
        {showQuickReply && <IconButton label={post.replyCount ? `回复，已有 ${post.replyCount} 条` : "回复"} onClick={() => setReplying((value) => !value)}><ReplyIcon /></IconButton>}
        {!detail && <Link className="icon-control" href={`/posts/${post.id}`} aria-label="查看讨论" title="查看讨论"><ThreadIcon /></Link>}
        <IconButton label="编辑帖子" onClick={() => setEditing(true)}><EditIcon /></IconButton>
        <IconButton label="将帖子移入回收站" onClick={() => void trash()} disabled={busy}><TrashIcon /></IconButton>
      </div>
      {error && <p className="inline-error">{error}</p>}
      {replying && (
        <div className="quick-reply">
          <Composer kind="reply" userId={userId} postId={post.id} onDone={() => { setReplying(false); onChanged(); }} onCancel={() => setReplying(false)} />
        </div>
      )}
      {!detail && post.recentReplies.length > 0 && (
        <section className="recent-replies" aria-label="最近回复">
          {post.replyCount > 3 && <Link className="view-all-replies icon-control" href={`/posts/${post.id}`} aria-label={`查看全部 ${post.replyCount} 条回复`} title={`查看全部 ${post.replyCount} 条回复`}><ThreadIcon /></Link>}
          {post.recentReplies.map((reply) => <ReplyItem key={reply.id} reply={reply} userId={userId} onChanged={onChanged} />)}
        </section>
      )}
    </article>
  );
}
