import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getAllowedEmail, isPortalConfigured } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  IMAGE_BUCKET,
  POSTS_PER_PAGE,
  REPLIES_PER_PAGE,
  SIGNED_URL_TTL_SECONDS,
} from "./constants";
import type {
  TimelineImage,
  TimelinePage,
  TimelinePost,
  TimelineReply,
} from "./types";

type PortalContext = { supabase: SupabaseClient; user: User };
type Cursor = { publishedAt: string; id: string };

type ImageRow = {
  id: string;
  storage_path: string;
  width: number;
  height: number;
  byte_size: number;
  sort_order?: number;
  post_id?: string;
  reply_id?: string;
};

type PostRow = {
  id: string;
  body: string | null;
  published_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type ReplyRow = {
  id: string;
  post_id: string;
  body: string | null;
  published_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export async function getPortalContext(): Promise<PortalContext | null> {
  if (!isPortalConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.email?.toLowerCase() !== getAllowedEmail()) return null;
  return { supabase, user };
}

export function currentShanghaiMonth(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

export function normalizeMonth(value?: string | null) {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return currentShanghaiMonth();
  return value;
}

export function monthBounds(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const nextYear = monthNumber === 12 ? year + 1 : year;
  const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;
  return {
    start: `${month}-01T00:00:00+08:00`,
    end: `${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00+08:00`,
  };
}

function encodeCursor(row: Cursor) {
  return Buffer.from(JSON.stringify(row), "utf8").toString("base64url");
}

function decodeCursor(value?: string | null): Cursor | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Cursor;
    if (!parsed.id || !parsed.publishedAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function signRows(supabase: SupabaseClient, rows: ImageRow[]) {
  const paths = [...new Set(rows.map((row) => row.storage_path))];
  if (!paths.length) return new Map<string, string>();
  const { data, error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
  if (error) throw error;
  const signedUrls = new Map<string, string>();
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) signedUrls.set(item.path, item.signedUrl);
  }
  return signedUrls;
}

function mapImage(row: ImageRow, signedUrls: Map<string, string>): TimelineImage {
  return {
    id: row.id,
    storagePath: row.storage_path,
    signedUrl: signedUrls.get(row.storage_path) ?? "",
    width: row.width,
    height: row.height,
    byteSize: row.byte_size,
    sortOrder: row.sort_order ?? 0,
  };
}

export async function listMonths(context: PortalContext) {
  const { data, error } = await context.supabase
    .from("posts")
    .select("published_at")
    .eq("user_id", context.user.id)
    .eq("status", "published")
    .is("deleted_at", null)
    .order("published_at", { ascending: false })
    .limit(5000);
  if (error) throw error;
  const months = new Set<string>();
  for (const row of data ?? []) months.add(currentShanghaiMonth(new Date(row.published_at)));
  months.add(currentShanghaiMonth());
  return [...months].sort().reverse();
}

export async function getTimelinePage(
  context: PortalContext,
  month: string,
  cursorValue?: string | null,
): Promise<TimelinePage> {
  const { start, end } = monthBounds(month);
  const cursor = decodeCursor(cursorValue);
  let query = context.supabase
    .from("posts")
    .select("id,body,published_at,updated_at,deleted_at")
    .eq("user_id", context.user.id)
    .eq("status", "published")
    .is("deleted_at", null)
    .gte("published_at", start)
    .lt("published_at", end)
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(POSTS_PER_PAGE + 1);
  if (cursor) {
    query = query.or(
      `published_at.lt.${cursor.publishedAt},and(published_at.eq.${cursor.publishedAt},id.lt.${cursor.id})`,
    );
  }
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as PostRow[];
  const hasMore = rows.length > POSTS_PER_PAGE;
  const pageRows = rows.slice(0, POSTS_PER_PAGE);
  const posts = await hydratePosts(context, pageRows);
  const last = pageRows.at(-1);
  return {
    posts,
    nextCursor: hasMore && last ? encodeCursor({ publishedAt: last.published_at, id: last.id }) : null,
  };
}

async function hydratePosts(context: PortalContext, posts: PostRow[]): Promise<TimelinePost[]> {
  if (!posts.length) return [];
  const postIds = posts.map((post) => post.id);
  const [{ data: imageData, error: imageError }, { data: replyData, error: replyError }] = await Promise.all([
    context.supabase
      .from("post_images")
      .select("id,post_id,storage_path,width,height,byte_size,sort_order")
      .in("post_id", postIds)
      .order("sort_order", { ascending: true }),
    context.supabase
      .from("post_replies")
      .select("id,post_id,body,published_at,updated_at,deleted_at")
      .in("post_id", postIds)
      .eq("status", "published")
      .is("deleted_at", null)
      .order("published_at", { ascending: false })
      .limit(5000),
  ]);
  if (imageError) throw imageError;
  if (replyError) throw replyError;

  const imageRows = (imageData ?? []) as ImageRow[];
  const replyRows = (replyData ?? []) as ReplyRow[];
  const groupedReplies = new Map<string, ReplyRow[]>();
  for (const reply of replyRows) {
    const bucket = groupedReplies.get(reply.post_id) ?? [];
    bucket.push(reply);
    groupedReplies.set(reply.post_id, bucket);
  }
  const recentReplyRows = [...groupedReplies.values()].flatMap((items) => items.slice(0, 3));
  const recentReplyIds = recentReplyRows.map((reply) => reply.id);
  const { data: replyImageData, error: replyImageError } = recentReplyIds.length
    ? await context.supabase
        .from("reply_images")
        .select("id,reply_id,storage_path,width,height,byte_size")
        .in("reply_id", recentReplyIds)
    : { data: [], error: null };
  if (replyImageError) throw replyImageError;
  const replyImageRows = (replyImageData ?? []) as ImageRow[];
  const signedUrls = await signRows(context.supabase, [...imageRows, ...replyImageRows]);
  const imagesByPost = new Map<string, TimelineImage[]>();
  for (const row of imageRows) {
    const bucket = imagesByPost.get(row.post_id!) ?? [];
    bucket.push(mapImage(row, signedUrls));
    imagesByPost.set(row.post_id!, bucket);
  }
  const imageByReply = new Map(
    replyImageRows.map((row) => [row.reply_id!, mapImage(row, signedUrls)]),
  );

  return posts.map((post) => {
    const allReplies = groupedReplies.get(post.id) ?? [];
    const recentReplies = allReplies
      .slice(0, 3)
      .reverse()
      .map((reply) => mapReply(reply, imageByReply.get(reply.id) ?? null));
    return {
      id: post.id,
      body: post.body ?? "",
      publishedAt: post.published_at,
      updatedAt: post.updated_at,
      deletedAt: post.deleted_at,
      images: imagesByPost.get(post.id) ?? [],
      recentReplies,
      replyCount: allReplies.length,
    };
  });
}

function mapReply(row: ReplyRow, image: TimelineImage | null): TimelineReply {
  return {
    id: row.id,
    postId: row.post_id,
    body: row.body ?? "",
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    image,
  };
}

export async function getPostDetail(context: PortalContext, postId: string) {
  const { data, error } = await context.supabase
    .from("posts")
    .select("id,body,published_at,updated_at,deleted_at")
    .eq("id", postId)
    .eq("user_id", context.user.id)
    .eq("status", "published")
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const hydrated = await hydratePosts(context, [data as PostRow]);
  return hydrated[0] ?? null;
}

export async function getRepliesPage(context: PortalContext, postId: string, cursorValue?: string | null) {
  const cursor = decodeCursor(cursorValue);
  let query = context.supabase
    .from("post_replies")
    .select("id,post_id,body,published_at,updated_at,deleted_at")
    .eq("post_id", postId)
    .eq("user_id", context.user.id)
    .eq("status", "published")
    .is("deleted_at", null)
    .order("published_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(REPLIES_PER_PAGE + 1);
  if (cursor) {
    query = query.or(
      `published_at.gt.${cursor.publishedAt},and(published_at.eq.${cursor.publishedAt},id.gt.${cursor.id})`,
    );
  }
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as ReplyRow[];
  const hasMore = rows.length > REPLIES_PER_PAGE;
  const pageRows = rows.slice(0, REPLIES_PER_PAGE);
  const replyIds = pageRows.map((reply) => reply.id);
  const { data: imageData, error: imageError } = replyIds.length
    ? await context.supabase
        .from("reply_images")
        .select("id,reply_id,storage_path,width,height,byte_size")
        .in("reply_id", replyIds)
    : { data: [], error: null };
  if (imageError) throw imageError;
  const imageRows = (imageData ?? []) as ImageRow[];
  const signedUrls = await signRows(context.supabase, imageRows);
  const imageByReply = new Map(imageRows.map((row) => [row.reply_id!, mapImage(row, signedUrls)]));
  const last = pageRows.at(-1);
  return {
    replies: pageRows.map((reply) => mapReply(reply, imageByReply.get(reply.id) ?? null)),
    nextCursor: hasMore && last ? encodeCursor({ publishedAt: last.published_at, id: last.id }) : null,
  };
}

export async function getTrashData(context: PortalContext) {
  const [{ data: postData, error: postError }, { data: replyData, error: replyError }] = await Promise.all([
    context.supabase
      .from("posts")
      .select("id,body,published_at,updated_at,deleted_at")
      .eq("user_id", context.user.id)
      .eq("status", "published")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
    context.supabase
      .from("post_replies")
      .select("id,post_id,body,published_at,updated_at,deleted_at")
      .eq("user_id", context.user.id)
      .eq("status", "published")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
  ]);
  if (postError) throw postError;
  if (replyError) throw replyError;
  const deletedPosts = (postData ?? []) as PostRow[];
  const deletedPostIds = new Set(deletedPosts.map((post) => post.id));
  const deletedReplies = (replyData ?? []) as ReplyRow[];
  const activeParentIds = [...new Set(deletedReplies.map((reply) => reply.post_id).filter((id) => !deletedPostIds.has(id)))];
  const { data: parentData, error: parentError } = activeParentIds.length
    ? await context.supabase
        .from("posts")
        .select("id,body")
        .in("id", activeParentIds)
        .is("deleted_at", null)
    : { data: [], error: null };
  if (parentError) throw parentError;
  const parentBodies = new Map((parentData ?? []).map((post) => [post.id, post.body ?? ""]));
  return {
    posts: deletedPosts.map((post) => ({
      id: post.id,
      body: post.body ?? "",
      publishedAt: post.published_at,
      deletedAt: post.deleted_at!,
    })),
    replies: deletedReplies
      .filter((reply) => parentBodies.has(reply.post_id))
      .map((reply) => ({
        id: reply.id,
        postId: reply.post_id,
        body: reply.body ?? "",
        publishedAt: reply.published_at,
        deletedAt: reply.deleted_at!,
        parentBody: parentBodies.get(reply.post_id) ?? "",
      })),
  };
}
