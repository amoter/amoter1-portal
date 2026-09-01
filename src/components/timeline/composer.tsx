"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, EditIcon, IconButton, ImagePlusIcon, SendIcon, CheckIcon } from "@/components/icons";
import { IMAGE_BUCKET } from "@/lib/timeline/constants";
import { prepareImage, type PreparedImage } from "@/lib/timeline/image-client";
import type { TimelineImage, UploadDescriptor } from "@/lib/timeline/types";

type ComposerImage =
  | { kind: "existing"; image: TimelineImage }
  | { kind: "new"; image: PreparedImage };

type Props = {
  kind: "post" | "reply";
  userId: string;
  postId?: string;
  resourceId?: string;
  initialBody?: string;
  initialImages?: TimelineImage[];
  editing?: boolean;
  onDone: () => void;
  onCancel?: () => void;
};

async function jsonRequest(url: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const payload = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!response.ok) throw new Error(payload.error ?? "操作失败，请重试。" );
  return payload;
}

export function Composer({
  kind,
  userId,
  postId,
  resourceId,
  initialBody = "",
  initialImages = [],
  editing = false,
  onDone,
  onCancel,
}: Props) {
  const bodyLimit = kind === "post" ? 1000 : 500;
  const imageLimit = kind === "post" ? 4 : 1;
  const [body, setBody] = useState(initialBody);
  const [images, setImages] = useState<ComposerImage[]>(initialImages.map((image) => ({ kind: "existing", image })));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setMessage("");
    if (images.length + files.length > imageLimit) {
      setMessage(`最多只能添加 ${imageLimit} 张图片。`);
      return;
    }
    try {
      const prepared = await Promise.all([...files].map(prepareImage));
      setImages((current) => [...current, ...prepared.map((image) => ({ kind: "new" as const, image }))]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "图片处理失败。" );
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function removeImage(index: number) {
    setImages((current) => {
      const item = current[index];
      if (item?.kind === "new") URL.revokeObjectURL(item.image.previewUrl);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  function moveImage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function submit() {
    if (busy) return;
    if (!body.trim() && !images.length) {
      setMessage("请写点内容或添加图片。" );
      return;
    }
    setBusy(true);
    setMessage("正在准备…");
    const uploadedPaths: string[] = [];
    try {
      let id = resourceId;
      if (!editing) {
        const draftUrl = kind === "post" ? "/api/posts/draft" : `/api/posts/${postId}/replies`;
        const draft = await jsonRequest(draftUrl, { method: "POST" });
        id = draft.id;
      }
      if (!id) throw new Error("无法创建草稿。" );
      const folderKind = kind === "post" ? "posts" : "replies";
      const supabase = createClient();
      const descriptors: UploadDescriptor[] = [];
      for (let index = 0; index < images.length; index += 1) {
        const item = images[index];
        if (item.kind === "existing") {
          descriptors.push({
            id: item.image.id,
            storagePath: item.image.storagePath,
            width: item.image.width,
            height: item.image.height,
            byteSize: item.image.byteSize,
            sortOrder: index,
          });
          continue;
        }
        setMessage(`正在上传图片 ${index + 1}/${images.length}…`);
        const storagePath = `${userId}/${folderKind}/${id}/${item.image.id}.webp`;
        const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(storagePath, item.image.file, {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: false,
        });
        if (error) throw new Error("图片上传失败，请重试。" );
        uploadedPaths.push(storagePath);
        descriptors.push({
          id: item.image.id,
          storagePath,
          width: item.image.width,
          height: item.image.height,
          byteSize: item.image.byteSize,
          sortOrder: index,
        });
      }
      setMessage(editing ? "正在保存修改…" : "正在发布…");
      const endpoint = kind === "post" ? `/api/posts/${id}` : `/api/replies/${id}`;
      await jsonRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({ action: editing ? "update" : "publish", body, images: descriptors }),
      });
      images.forEach((item) => item.kind === "new" && URL.revokeObjectURL(item.image.previewUrl));
      setBody("");
      setImages([]);
      setMessage("");
      onDone();
    } catch (error) {
      if (uploadedPaths.length) {
        const supabase = createClient();
        await supabase.storage.from(IMAGE_BUCKET).remove(uploadedPaths);
      }
      setMessage(error instanceof Error ? error.message : "操作失败，请重试。" );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`composer ${editing ? "composer-editing" : ""}`}>
      <textarea
        className="composer-textarea"
        value={body}
        maxLength={bodyLimit}
        onChange={(event) => setBody(event.target.value)}
        placeholder={kind === "post" ? "记录此刻的想法…" : "写下回复…"}
        aria-label={kind === "post" ? "帖子内容" : "回复内容"}
      />
      {images.length > 0 && (
        <div className="composer-previews">
          {images.map((item, index) => {
            const src = item.kind === "new" ? item.image.previewUrl : item.image.signedUrl;
            return (
              <div className="composer-preview" key={item.image.id}>
                <img src={src} alt="" />
                <div className="preview-actions">
                  {imageLimit > 1 && <IconButton label="图片前移" onClick={() => moveImage(index, -1)} disabled={index === 0 || busy}><ChevronLeftIcon /></IconButton>}
                  {imageLimit > 1 && <IconButton label="图片后移" onClick={() => moveImage(index, 1)} disabled={index === images.length - 1 || busy}><ChevronRightIcon /></IconButton>}
                  <IconButton label="移除图片" onClick={() => removeImage(index)} disabled={busy}><CloseIcon /></IconButton>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="composer-footer">
        <div className="composer-tools">
          <input ref={inputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple={imageLimit > 1} onChange={(event) => void addFiles(event.target.files)} />
          <IconButton className="icon-button" label="添加图片" onClick={() => inputRef.current?.click()} disabled={busy || images.length >= imageLimit}><ImagePlusIcon /></IconButton>
          <span className={body.length >= bodyLimit ? "char-count limit" : "char-count"}>{body.length}/{bodyLimit}</span>
        </div>
        <div className="composer-actions">
          {onCancel && <IconButton className="ghost-button small" label="取消" onClick={onCancel} disabled={busy}><CloseIcon /></IconButton>}
          <IconButton className="primary-button small" label={busy ? "处理中" : editing ? "保存修改" : kind === "post" ? "发布帖子" : "发布回复"} onClick={() => void submit()} disabled={busy}>{busy ? <EditIcon /> : editing ? <CheckIcon /> : <SendIcon />}</IconButton>
        </div>
      </div>
      {message && <p className={busy ? "composer-message" : "composer-message error"}>{message}</p>}
    </section>
  );
}
