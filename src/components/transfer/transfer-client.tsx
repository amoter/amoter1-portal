"use client";

/* eslint-disable @next/next/no-img-element */
import { DragEvent, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { EmptyState } from "@/components/common/empty-state";
import {
  CloseIcon,
  DownloadIcon,
  IconButton,
  ImagePlusIcon,
  SendIcon,
} from "@/components/common/icons";
import { TRANSFER_BUCKET, TRANSFER_MAX_BYTES, TRANSFER_MIME_TYPES } from "@/lib/transfer/constants";
import type { TransferItem } from "@/lib/transfer/types";

type Props = { initialTransfers: TransferItem[] };

function formatBytes(value: number) {
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

function formatExpiry(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

async function readError(response: Response) {
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  return payload.error ?? "操作失败，请稍后重试。";
}

export function TransferClient({ initialTransfers }: Props) {
  const [transfers, setTransfers] = useState(initialTransfers);
  const [uploading, setUploading] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [message, setMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadingRef = useRef(false);
  const deletingIdsRef = useRef(new Set<string>());

  async function refresh() {
    const response = await fetch("/api/transfers", { cache: "no-store" });
    if (!response.ok) throw new Error(await readError(response));
    const payload = (await response.json()) as { transfers: TransferItem[] };
    setTransfers(payload.transfers);
  }

  async function upload(file: File) {
    setMessage("");
    if (!(TRANSFER_MIME_TYPES as readonly string[]).includes(file.type)) {
      setMessage("仅支持 JPEG、PNG 或 WebP 图片。");
      return;
    }
    if (file.size > TRANSFER_MAX_BYTES) {
      setMessage("单张图片不能超过 10MB。");
      return;
    }
    if (uploadingRef.current) return;
    uploadingRef.current = true;
    setUploading(true);
    let transferId = "";
    try {
      const draftResponse = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, mimeType: file.type, byteSize: file.size }),
      });
      if (!draftResponse.ok) throw new Error(await readError(draftResponse));
      const draft = (await draftResponse.json()) as { id: string; storagePath: string };
      transferId = draft.id;
      setMessage("正在上传原图…");
      const supabase = createClient();
      const { error } = await supabase.storage
        .from(TRANSFER_BUCKET)
        .upload(draft.storagePath, file, {
          contentType: file.type,
          cacheControl: "3600",
          upsert: false,
        });
      if (error) throw new Error("图片上传失败，请重试。");
      const finalizeResponse = await fetch(`/api/transfers/${transferId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "finalize" }),
      });
      if (!finalizeResponse.ok) throw new Error(await readError(finalizeResponse));
      await refresh();
      setMessage("图片已上传，可在其他登录设备下载。");
    } catch (error) {
      if (transferId)
        await fetch(`/api/transfers/${transferId}`, { method: "DELETE" }).catch(() => undefined);
      setMessage(error instanceof Error ? error.message : "操作失败，请重试。");
    } finally {
      setUploading(false);
      uploadingRef.current = false;
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove(id: string) {
    if (deletingIdsRef.current.has(id)) return;
    deletingIdsRef.current.add(id);
    setDeletingIds((current) => new Set(current).add(id));
    setMessage("");
    try {
      const response = await fetch(`/api/transfers/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      setTransfers((current) => current.filter((item) => item.id !== id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "删除失败，请重试。");
    } finally {
      setDeletingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      deletingIdsRef.current.delete(id);
    }
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void upload(file);
  }

  return (
    <section className="transfer-panel">
      <div
        className={`transfer-dropzone${dragging ? " is-dragging" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        <span className="transfer-drop-icon">
          <ImagePlusIcon size={24} />
        </span>
        <h2>拖入图片，或点击选择</h2>
        <p>支持 JPEG、PNG、WebP，单张最大 10MB；不压缩、不转换。</p>
        <button
          className="primary-button transfer-select"
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? "正在处理…" : "选择图片"}
          <SendIcon size={16} />
        </button>
      </div>
      {message && <p className="transfer-message">{message}</p>}
      {transfers.length ? (
        <div className="transfer-list">
          {transfers.map((item) => (
            <article className="transfer-item" key={item.id}>
              <a
                className="transfer-preview"
                href={item.downloadUrl}
                target="_blank"
                rel="noreferrer"
              >
                <img src={item.downloadUrl} alt="" loading="lazy" decoding="async" />
              </a>
              <div className="transfer-meta">
                <strong>{item.originalName}</strong>
                <span>
                  {formatBytes(item.byteSize)} · 过期于 {formatExpiry(item.expiresAt)}
                </span>
              </div>
              <div className="transfer-actions">
                <a
                  className="icon-control"
                  href={item.downloadUrl}
                  download={item.originalName}
                  aria-label="下载图片"
                  title="下载图片"
                >
                  <DownloadIcon />
                </a>
                <IconButton
                  label="删除传输"
                  onClick={() => void remove(item.id)}
                  disabled={deletingIds.has(item.id)}
                >
                  <CloseIcon />
                </IconButton>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState compact title="还没有临时图片" description="上传一张图片后，它会出现在这里。" />
      )}
    </section>
  );
}
