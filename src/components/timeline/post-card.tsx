"use client";

import Link from "next/link";
import { useState, type DragEventHandler } from "react";
import { EditIcon, IconButton, ReplyIcon, ThreadIcon, TrashIcon } from "@/components/common/icons";
import { PersonalAvatar } from "@/components/common/personal-avatar";
import { runTimelineAction } from "@/lib/timeline/client";
import type { TimelinePost, TimelineReply } from "@/lib/timeline/types";
import { Composer } from "./composer";
import { formatTimelineTime, ImageGrid, TextWithLinks, wasEdited } from "./content";
import { ReplyItem } from "./reply-item";

type PostCardProps = {
  post: TimelinePost;
  userId: string;
  onChanged: () => void;
  onRemoved?: (postId: string) => void;
  onReplyRemoved?: (reply: TimelineReply) => void;
  showQuickReply?: boolean;
  detail?: boolean;
  draggable?: boolean;
  dragging?: boolean;
  onDragStart?: DragEventHandler<HTMLElement>;
  onDragEnd?: DragEventHandler<HTMLElement>;
};

export function PostCard({
  post,
  userId,
  onChanged,
  onRemoved,
  onReplyRemoved,
  showQuickReply = true,
  detail = false,
  draggable = false,
  dragging = false,
  onDragStart,
  onDragEnd,
}: PostCardProps) {
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function moveToTrash() {
    setBusy(true);
    setError("");
    try {
      await runTimelineAction(`/api/posts/${post.id}`, "trash");
      if (onRemoved) onRemoved(post.id);
      else onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败。");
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
          onDone={() => {
            setEditing(false);
            onChanged();
          }}
          onCancel={() => setEditing(false)}
        />
      </article>
    );
  }

  return (
    <article
      className={`post-card${detail ? " post-detail" : ""}${dragging ? " is-dragging" : ""}`}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <header className="post-meta-row">
        <PersonalAvatar />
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
        {showQuickReply && (
          <IconButton
            label={post.replyCount ? `回复，已有 ${post.replyCount} 条` : "回复"}
            onClick={() => setReplying((value) => !value)}
          >
            <ReplyIcon />
          </IconButton>
        )}
        {!detail && (
          <Link
            className="icon-control"
            href={`/posts/${post.id}`}
            aria-label="查看讨论"
            title="查看讨论"
          >
            <ThreadIcon />
          </Link>
        )}
        <IconButton label="编辑帖子" onClick={() => setEditing(true)}>
          <EditIcon />
        </IconButton>
        <IconButton label="将帖子移入回收站" onClick={() => void moveToTrash()} disabled={busy}>
          <TrashIcon />
        </IconButton>
      </div>
      {error && <p className="inline-error">{error}</p>}
      {replying && (
        <div className="quick-reply">
          <Composer
            kind="reply"
            userId={userId}
            postId={post.id}
            onDone={() => {
              setReplying(false);
              onChanged();
            }}
            onCancel={() => setReplying(false)}
          />
        </div>
      )}
      {!detail && post.recentReplies.length > 0 && (
        <section className="recent-replies" aria-label="最近回复">
          {post.replyCount > 3 && (
            <Link
              className="view-all-replies icon-control"
              href={`/posts/${post.id}`}
              aria-label={`查看全部 ${post.replyCount} 条回复`}
              title={`查看全部 ${post.replyCount} 条回复`}
            >
              <ThreadIcon />
            </Link>
          )}
          {post.recentReplies.map((reply) => (
            <ReplyItem
              key={reply.id}
              reply={reply}
              userId={userId}
              onChanged={onChanged}
              onRemoved={onReplyRemoved}
            />
          ))}
        </section>
      )}
    </article>
  );
}
