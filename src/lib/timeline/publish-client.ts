import { createClient } from "@/lib/supabase/client";
import { IMAGE_BUCKET } from "./constants";
import type { PreparedImage } from "./image-client";
import type { TimelineImage, UploadDescriptor } from "./types";

export type PublishImage =
  { kind: "existing"; image: TimelineImage } | { kind: "new"; image: PreparedImage };

type PublishTimelineContentInput = {
  kind: "post" | "reply";
  userId: string;
  postId?: string;
  resourceId?: string;
  body: string;
  images: PublishImage[];
  editing: boolean;
  onProgress: (message: string) => void;
};

async function jsonRequest(url: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const payload = (await response.json().catch(() => ({}))) as {
    id?: string;
    error?: string;
  };
  if (!response.ok) throw new Error(payload.error ?? "操作失败，请重试。");
  return payload;
}

export async function publishTimelineContent({
  kind,
  userId,
  postId,
  resourceId,
  body,
  images,
  editing,
  onProgress,
}: PublishTimelineContentInput) {
  const uploadedPaths: string[] = [];

  try {
    let id = resourceId;
    if (!editing) {
      const draftUrl = kind === "post" ? "/api/posts/draft" : `/api/posts/${postId}/replies`;
      const draft = await jsonRequest(draftUrl, { method: "POST" });
      id = draft.id;
    }
    if (!id) throw new Error("无法创建草稿。");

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

      onProgress(`正在上传图片 ${index + 1}/${images.length}…`);
      const storagePath = `${userId}/${folderKind}/${id}/${item.image.id}.webp`;
      const { error } = await supabase.storage
        .from(IMAGE_BUCKET)
        .upload(storagePath, item.image.file, {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: false,
        });
      if (error) throw new Error("图片上传失败，请重试。");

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

    onProgress(editing ? "正在保存修改…" : "正在发布…");
    const endpoint = kind === "post" ? `/api/posts/${id}` : `/api/replies/${id}`;
    await jsonRequest(endpoint, {
      method: "POST",
      body: JSON.stringify({
        action: editing ? "update" : "publish",
        body,
        images: descriptors,
      }),
    });
  } catch (error) {
    if (uploadedPaths.length) {
      const supabase = createClient();
      await supabase.storage.from(IMAGE_BUCKET).remove(uploadedPaths);
    }
    throw error;
  }
}
