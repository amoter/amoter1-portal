"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  IconButton,
  PlusIcon,
  SendIcon,
} from "@/components/common/icons";
import { prepareImage } from "@/lib/timeline/image-client";
import { publishTimelineContent, type PublishImage } from "@/lib/timeline/publish-client";
import type { TimelineImage } from "@/lib/timeline/types";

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
  const [images, setImages] = useState<PublishImage[]>(
    initialImages.map((image) => ({ kind: "existing", image })),
  );
  const [busy, setBusy] = useState(false);
  const [preparingImages, setPreparingImages] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const submitLockedRef = useRef(false);
  const imagePreparationLockedRef = useRef(false);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    if (imagePreparationLockedRef.current) return;
    setMessage("");
    if (images.length + files.length > imageLimit) {
      setMessage(`最多只能添加 ${imageLimit} 张图片。`);
      return;
    }
    imagePreparationLockedRef.current = true;
    setPreparingImages(true);
    setMessage("正在处理图片…");
    try {
      const prepared = await Promise.all([...files].map(prepareImage));
      setImages((current) => [
        ...current,
        ...prepared.map((image) => ({ kind: "new" as const, image })),
      ]);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "图片处理失败。");
    } finally {
      imagePreparationLockedRef.current = false;
      setPreparingImages(false);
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
    if (submitLockedRef.current) return;
    if (!body.trim() && !images.length) {
      setMessage("请写点内容或添加图片。");
      return;
    }
    submitLockedRef.current = true;
    setBusy(true);
    setMessage("正在准备…");
    try {
      await publishTimelineContent({
        kind,
        userId,
        postId,
        resourceId,
        body,
        images,
        editing,
        onProgress: setMessage,
      });
      images.forEach((item) => item.kind === "new" && URL.revokeObjectURL(item.image.previewUrl));
      setBody("");
      setImages([]);
      setMessage("");
      onDone();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "操作失败，请重试。");
    } finally {
      submitLockedRef.current = false;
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
                <img src={src} alt="" decoding="async" />
                <div className="preview-actions">
                  {imageLimit > 1 && (
                    <IconButton
                      label="图片前移"
                      onClick={() => moveImage(index, -1)}
                      disabled={index === 0 || busy}
                    >
                      <ChevronLeftIcon />
                    </IconButton>
                  )}
                  {imageLimit > 1 && (
                    <IconButton
                      label="图片后移"
                      onClick={() => moveImage(index, 1)}
                      disabled={index === images.length - 1 || busy}
                    >
                      <ChevronRightIcon />
                    </IconButton>
                  )}
                  <IconButton label="移除图片" onClick={() => removeImage(index)} disabled={busy}>
                    <CloseIcon />
                  </IconButton>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="composer-footer">
        <div className="composer-tools">
          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={imageLimit > 1}
            disabled={busy || preparingImages}
            onChange={(event) => void addFiles(event.target.files)}
          />
          <IconButton
            className="icon-button"
            label="添加图片"
            onClick={() => inputRef.current?.click()}
            disabled={busy || preparingImages || images.length >= imageLimit}
          >
            <PlusIcon />
          </IconButton>
          <span className={body.length >= bodyLimit ? "char-count limit" : "char-count"}>
            {body.length}/{bodyLimit}
          </span>
        </div>
        <div className="composer-actions">
          {onCancel && (
            <IconButton
              className="ghost-button small"
              label="取消"
              onClick={onCancel}
              disabled={busy}
            >
              <CloseIcon />
            </IconButton>
          )}
          <IconButton
            className="primary-button small"
            label={
              busy ? "处理中" : editing ? "保存修改" : kind === "post" ? "发布帖子" : "发布回复"
            }
            onClick={() => void submit()}
            disabled={busy}
          >
            {busy ? <EditIcon /> : editing ? <CheckIcon /> : <SendIcon />}
          </IconButton>
        </div>
      </div>
      {message && (
        <p className={busy || preparingImages ? "composer-message" : "composer-message error"}>
          {message}
        </p>
      )}
    </section>
  );
}
