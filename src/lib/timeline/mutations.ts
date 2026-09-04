import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  IMAGE_BUCKET,
  POST_BODY_LIMIT,
  POST_IMAGE_LIMIT,
  REPLY_BODY_LIMIT,
  STORED_IMAGE_LIMIT_BYTES,
} from "./constants";
import type { UploadDescriptor } from "./types";

export class TimelineError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

type Context = { supabase: SupabaseClient; user: User };
type ResourceKind = "posts" | "replies";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseBody(value: unknown, limit: number) {
  if (typeof value !== "string") return "";
  const body = value.trim();
  if (body.length > limit) throw new TimelineError(`文字不能超过 ${limit} 字。`);
  return body;
}

function validateDescriptors(
  value: unknown,
  userId: string,
  kind: ResourceKind,
  parentId: string,
  limit: number,
) {
  if (!Array.isArray(value) || value.length > limit)
    throw new TimelineError(`最多只能上传 ${limit} 张图片。`);
  const seenIds = new Set<string>();
  const seenOrders = new Set<number>();
  return value.map((raw, index) => {
    const item = raw as Partial<UploadDescriptor>;
    const expectedPath = `${userId}/${kind}/${parentId}/${item.id}.webp`;
    if (
      !item.id ||
      !UUID_RE.test(item.id) ||
      seenIds.has(item.id) ||
      item.storagePath !== expectedPath ||
      !Number.isInteger(item.width) ||
      !Number.isInteger(item.height) ||
      !Number.isInteger(item.byteSize) ||
      !Number.isInteger(item.sortOrder) ||
      item.width! < 1 ||
      item.width! > 1920 ||
      item.height! < 1 ||
      item.height! > 1920 ||
      item.byteSize! < 1 ||
      item.byteSize! > STORED_IMAGE_LIMIT_BYTES ||
      item.sortOrder! < 0 ||
      item.sortOrder! >= limit ||
      seenOrders.has(item.sortOrder!)
    ) {
      throw new TimelineError(`第 ${index + 1} 张图片信息无效。`);
    }
    seenIds.add(item.id);
    seenOrders.add(item.sortOrder!);
    return item as UploadDescriptor;
  });
}

async function verifyStoredFiles(
  supabase: SupabaseClient,
  userId: string,
  kind: ResourceKind,
  parentId: string,
  images: UploadDescriptor[],
) {
  if (!images.length) return;
  const folder = `${userId}/${kind}/${parentId}`;
  const { data, error } = await supabase.storage.from(IMAGE_BUCKET).list(folder, { limit: 10 });
  if (error) throw new TimelineError("无法验证已上传的图片，请重试。", 502);
  const files = new Map((data ?? []).map((file) => [file.name, file]));
  for (const image of images) {
    const file = files.get(`${image.id}.webp`);
    const metadata = file?.metadata as { size?: number; mimetype?: string } | undefined;
    if (!file || metadata?.mimetype !== "image/webp" || metadata.size !== image.byteSize) {
      throw new TimelineError("图片上传不完整，请重新选择图片。", 400);
    }
  }
}

async function removeObjects(supabase: SupabaseClient, paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove([...new Set(paths)]);
  if (error) throw new TimelineError("图片清理失败，请稍后重试。", 502);
}

async function removeFolder(supabase: SupabaseClient, folder: string) {
  const { data } = await supabase.storage.from(IMAGE_BUCKET).list(folder, { limit: 100 });
  const paths = (data ?? []).filter((file) => file.name).map((file) => `${folder}/${file.name}`);
  if (paths.length) await supabase.storage.from(IMAGE_BUCKET).remove(paths);
}

export async function cleanupStaleDrafts(context: Context) {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [{ data: posts }, { data: replies }] = await Promise.all([
    context.supabase
      .from("posts")
      .select("id")
      .eq("user_id", context.user.id)
      .eq("status", "draft")
      .lt("created_at", cutoff),
    context.supabase
      .from("post_replies")
      .select("id")
      .eq("user_id", context.user.id)
      .eq("status", "draft")
      .lt("created_at", cutoff),
  ]);
  await Promise.all([
    ...(posts ?? []).map((post) =>
      removeFolder(context.supabase, `${context.user.id}/posts/${post.id}`),
    ),
    ...(replies ?? []).map((reply) =>
      removeFolder(context.supabase, `${context.user.id}/replies/${reply.id}`),
    ),
  ]);
  if (posts?.length)
    await context.supabase
      .from("posts")
      .delete()
      .in(
        "id",
        posts.map((post) => post.id),
      );
  if (replies?.length)
    await context.supabase
      .from("post_replies")
      .delete()
      .in(
        "id",
        replies.map((reply) => reply.id),
      );
}

export async function createPostDraft(context: Context) {
  await cleanupStaleDrafts(context);
  const { data, error } = await context.supabase
    .from("posts")
    .insert({ user_id: context.user.id, status: "draft" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function publishPost(
  context: Context,
  postId: string,
  payload: Record<string, unknown>,
) {
  const body = parseBody(payload.body, POST_BODY_LIMIT);
  const images = validateDescriptors(
    payload.images,
    context.user.id,
    "posts",
    postId,
    POST_IMAGE_LIMIT,
  );
  if (!body && !images.length) throw new TimelineError("请写点内容或添加图片。");
  const { data: draft, error: draftError } = await context.supabase
    .from("posts")
    .select("id")
    .eq("id", postId)
    .eq("user_id", context.user.id)
    .eq("status", "draft")
    .maybeSingle();
  if (draftError) throw draftError;
  if (!draft) throw new TimelineError("草稿不存在或已经发布。", 404);
  await verifyStoredFiles(context.supabase, context.user.id, "posts", postId, images);
  if (images.length) {
    const { error } = await context.supabase.from("post_images").insert(
      images.map((image) => ({
        id: image.id,
        post_id: postId,
        user_id: context.user.id,
        storage_path: image.storagePath,
        width: image.width,
        height: image.height,
        byte_size: image.byteSize,
        sort_order: image.sortOrder,
      })),
    );
    if (error) throw error;
  }
  const { error } = await context.supabase
    .from("posts")
    .update({ body: body || null, status: "published", published_at: new Date().toISOString() })
    .eq("id", postId)
    .eq("user_id", context.user.id)
    .eq("status", "draft");
  if (error) throw error;
}

export async function updatePost(
  context: Context,
  postId: string,
  payload: Record<string, unknown>,
) {
  const body = parseBody(payload.body, POST_BODY_LIMIT);
  const images = validateDescriptors(
    payload.images,
    context.user.id,
    "posts",
    postId,
    POST_IMAGE_LIMIT,
  );
  if (!body && !images.length) throw new TimelineError("请保留文字或至少一张图片。");
  const { data: post, error: postError } = await context.supabase
    .from("posts")
    .select("id")
    .eq("id", postId)
    .eq("user_id", context.user.id)
    .eq("status", "published")
    .is("deleted_at", null)
    .maybeSingle();
  if (postError) throw postError;
  if (!post) throw new TimelineError("帖子不存在。", 404);
  await verifyStoredFiles(context.supabase, context.user.id, "posts", postId, images);
  const { data: existing, error: existingError } = await context.supabase
    .from("post_images")
    .select("id,storage_path")
    .eq("post_id", postId)
    .eq("user_id", context.user.id);
  if (existingError) throw existingError;
  const keepIds = new Set(images.map((image) => image.id));
  const removed = (existing ?? []).filter((image) => !keepIds.has(image.id));
  if (existing?.length) {
    const { error } = await context.supabase.from("post_images").delete().eq("post_id", postId);
    if (error) throw error;
  }
  if (images.length) {
    const { error } = await context.supabase.from("post_images").insert(
      images.map((image) => ({
        id: image.id,
        post_id: postId,
        user_id: context.user.id,
        storage_path: image.storagePath,
        width: image.width,
        height: image.height,
        byte_size: image.byteSize,
        sort_order: image.sortOrder,
      })),
    );
    if (error) throw error;
  }
  if (removed.length)
    await removeObjects(
      context.supabase,
      removed.map((image) => image.storage_path),
    );
  const { error } = await context.supabase
    .from("posts")
    .update({ body: body || null })
    .eq("id", postId)
    .eq("user_id", context.user.id);
  if (error) throw error;
}

export async function createReplyDraft(context: Context, postId: string) {
  await cleanupStaleDrafts(context);
  const { data: post, error: postError } = await context.supabase
    .from("posts")
    .select("id")
    .eq("id", postId)
    .eq("user_id", context.user.id)
    .eq("status", "published")
    .is("deleted_at", null)
    .maybeSingle();
  if (postError) throw postError;
  if (!post) throw new TimelineError("原帖不存在。", 404);
  const { data, error } = await context.supabase
    .from("post_replies")
    .insert({ post_id: postId, user_id: context.user.id, status: "draft" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function publishReply(
  context: Context,
  replyId: string,
  payload: Record<string, unknown>,
) {
  const body = parseBody(payload.body, REPLY_BODY_LIMIT);
  const images = validateDescriptors(payload.images, context.user.id, "replies", replyId, 1);
  if (!body && !images.length) throw new TimelineError("请写点内容或添加图片。");
  const { data: reply, error: replyError } = await context.supabase
    .from("post_replies")
    .select("id,post_id")
    .eq("id", replyId)
    .eq("user_id", context.user.id)
    .eq("status", "draft")
    .maybeSingle();
  if (replyError) throw replyError;
  if (!reply) throw new TimelineError("回复草稿不存在。", 404);
  await verifyStoredFiles(context.supabase, context.user.id, "replies", replyId, images);
  if (images[0]) {
    const image = images[0];
    const { error } = await context.supabase.from("reply_images").insert({
      id: image.id,
      reply_id: replyId,
      user_id: context.user.id,
      storage_path: image.storagePath,
      width: image.width,
      height: image.height,
      byte_size: image.byteSize,
    });
    if (error) throw error;
  }
  const { error } = await context.supabase
    .from("post_replies")
    .update({ body: body || null, status: "published", published_at: new Date().toISOString() })
    .eq("id", replyId)
    .eq("user_id", context.user.id)
    .eq("status", "draft");
  if (error) throw error;
}

export async function updateReply(
  context: Context,
  replyId: string,
  payload: Record<string, unknown>,
) {
  const body = parseBody(payload.body, REPLY_BODY_LIMIT);
  const images = validateDescriptors(payload.images, context.user.id, "replies", replyId, 1);
  if (!body && !images.length) throw new TimelineError("请保留文字或图片。");
  const { data: reply, error: replyError } = await context.supabase
    .from("post_replies")
    .select("id")
    .eq("id", replyId)
    .eq("user_id", context.user.id)
    .eq("status", "published")
    .is("deleted_at", null)
    .maybeSingle();
  if (replyError) throw replyError;
  if (!reply) throw new TimelineError("回复不存在。", 404);
  await verifyStoredFiles(context.supabase, context.user.id, "replies", replyId, images);
  const { data: existing, error: existingError } = await context.supabase
    .from("reply_images")
    .select("id,storage_path")
    .eq("reply_id", replyId)
    .maybeSingle();
  if (existingError) throw existingError;
  const removedStoragePath =
    existing && (!images[0] || images[0].id !== existing.id) ? existing.storage_path : null;
  if (removedStoragePath && existing) {
    const { error } = await context.supabase.from("reply_images").delete().eq("id", existing.id);
    if (error) throw error;
  }
  if (images[0]) {
    const image = images[0];
    const { error } = await context.supabase.from("reply_images").upsert({
      id: image.id,
      reply_id: replyId,
      user_id: context.user.id,
      storage_path: image.storagePath,
      width: image.width,
      height: image.height,
      byte_size: image.byteSize,
    });
    if (error) throw error;
  }
  if (removedStoragePath) await removeObjects(context.supabase, [removedStoragePath]);
  const { error } = await context.supabase
    .from("post_replies")
    .update({ body: body || null })
    .eq("id", replyId)
    .eq("user_id", context.user.id);
  if (error) throw error;
}

export async function setPostDeleted(context: Context, postId: string, deleted: boolean) {
  const { error } = await context.supabase
    .from("posts")
    .update({ deleted_at: deleted ? new Date().toISOString() : null })
    .eq("id", postId)
    .eq("user_id", context.user.id)
    .eq("status", "published");
  if (error) throw error;
}

export async function setReplyDeleted(context: Context, replyId: string, deleted: boolean) {
  const { error } = await context.supabase
    .from("post_replies")
    .update({ deleted_at: deleted ? new Date().toISOString() : null })
    .eq("id", replyId)
    .eq("user_id", context.user.id)
    .eq("status", "published");
  if (error) throw error;
}

export async function purgePost(context: Context, postId: string) {
  const { data: post, error: postError } = await context.supabase
    .from("posts")
    .select("id")
    .eq("id", postId)
    .eq("user_id", context.user.id)
    .not("deleted_at", "is", null)
    .maybeSingle();
  if (postError) throw postError;
  if (!post) throw new TimelineError("回收站中没有这条帖子。", 404);
  const [{ data: postImages }, { data: replies }] = await Promise.all([
    context.supabase.from("post_images").select("storage_path").eq("post_id", postId),
    context.supabase.from("post_replies").select("id").eq("post_id", postId),
  ]);
  const replyIds = (replies ?? []).map((reply) => reply.id);
  const { data: replyImages } = replyIds.length
    ? await context.supabase.from("reply_images").select("storage_path").in("reply_id", replyIds)
    : { data: [] };
  await removeObjects(context.supabase, [
    ...(postImages ?? []).map((image) => image.storage_path),
    ...(replyImages ?? []).map((image) => image.storage_path),
  ]);
  const { error } = await context.supabase
    .from("posts")
    .delete()
    .eq("id", postId)
    .eq("user_id", context.user.id);
  if (error) throw error;
}

export async function purgeReply(context: Context, replyId: string) {
  const { data: reply, error: replyError } = await context.supabase
    .from("post_replies")
    .select("id")
    .eq("id", replyId)
    .eq("user_id", context.user.id)
    .not("deleted_at", "is", null)
    .maybeSingle();
  if (replyError) throw replyError;
  if (!reply) throw new TimelineError("回收站中没有这条回复。", 404);
  const { data: image } = await context.supabase
    .from("reply_images")
    .select("storage_path")
    .eq("reply_id", replyId)
    .maybeSingle();
  if (image) await removeObjects(context.supabase, [image.storage_path]);
  const { error } = await context.supabase
    .from("post_replies")
    .delete()
    .eq("id", replyId)
    .eq("user_id", context.user.id);
  if (error) throw error;
}
