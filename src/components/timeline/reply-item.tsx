"use client";

import { useState } from "react";
import { EditIcon, IconButton, TrashIcon } from "@/components/common/icons";
import { runTimelineAction } from "@/lib/timeline/client";
import type { TimelineReply } from "@/lib/timeline/types";
import { Composer } from "./composer";
import { formatTimelineTime, ImageGrid, TextWithLinks, wasEdited } from "./content";

type ReplyItemProps = {
  reply: TimelineReply;
  userId: string;
  onChanged: () => void;
  onRemoved?: (reply: TimelineReply) => void;
};

export function ReplyItem({ reply, userId, onChanged, onRemoved }: ReplyItemProps) {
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
          onDone={() => {
            setEditing(false);
            onChanged();
          }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  async function moveToTrash() {
    setBusy(true);
    setError("");
    try {
      await runTimelineAction(`/api/replies/${reply.id}`, "trash");
      if (onRemoved) onRemoved(reply);
      else onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败。");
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
          <IconButton label="编辑回复" onClick={() => setEditing(true)}>
            <EditIcon />
          </IconButton>
          <IconButton label="将回复移入回收站" onClick={() => void moveToTrash()} disabled={busy}>
            <TrashIcon />
          </IconButton>
        </div>
        {error && <p className="inline-error">{error}</p>}
      </div>
    </article>
  );
}
