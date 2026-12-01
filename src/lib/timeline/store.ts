import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ensureAgentDataDir } from "@/lib/notes/store";
import type { Post, Reply } from "./types";

interface StoredReply {
  id: string;
  postId: string;
  content: string;
  createdAt: string;
  status?: string;
  deletedAt?: string | null;
}

interface StoredPost {
  id: string;
  content: string;
  createdAt: string;
  status?: string;
  deletedAt?: string | null;
  replies?: StoredReply[];
}

interface TimelineDataFile {
  posts: StoredPost[];
}

let writeSeq = 0;

function getTimelinePath(): string {
  return path.join(ensureAgentDataDir(), "timeline.json");
}

function writeFileAtomic(filePath: string, content: string): void {
  ensureAgentDataDir();
  writeSeq = (writeSeq + 1) % 100_000;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${writeSeq}.tmp`;
  fs.writeFileSync(/*turbopackIgnore: true*/ tmpPath, content, "utf8");
  fs.renameSync(/*turbopackIgnore: true*/ tmpPath, filePath);
}

function readTimelineFile(): TimelineDataFile {
  const filePath = getTimelinePath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    const initial: TimelineDataFile = { posts: [] };
    writeFileAtomic(filePath, `${JSON.stringify(initial, null, 2)}\n`);
    return initial;
  }

  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<TimelineDataFile>;
    if (!Array.isArray(parsed.posts)) return { posts: [] };
    return { posts: parsed.posts };
  } catch {
    return { posts: [] };
  }
}

function writeTimelineFile(data: TimelineDataFile): void {
  writeFileAtomic(getTimelinePath(), `${JSON.stringify(data, null, 2)}\n`);
}

/**
 * 获取所有可见帖子及单层回复（按时间倒序，直接读取本地服务器持久化文件）
 */
export async function getPosts(): Promise<Post[]> {
  const { posts } = readTimelineFile();
  return posts
    .filter((p) => p.status !== "draft" && !p.deletedAt)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .map((p) => ({
      id: p.id,
      content: p.content || "",
      createdAt: p.createdAt,
      replies: (p.replies ?? [])
        .filter((r) => r.status !== "draft" && !r.deletedAt)
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        )
        .map((r) => ({
          id: r.id,
          postId: p.id,
          content: r.content || "",
          createdAt: r.createdAt,
        })),
    }));
}

/**
 * 新建帖子（留痕）
 */
export async function createPost(content: string): Promise<Post | null> {
  const trimmed = typeof content === "string" ? content.trim() : "";
  if (!trimmed) return null;

  const now = new Date().toISOString();
  const newStored: StoredPost = {
    id: randomUUID(),
    content: trimmed,
    createdAt: now,
    status: "published",
    deletedAt: null,
    replies: [],
  };

  const data = readTimelineFile();
  data.posts.unshift(newStored);
  writeTimelineFile(data);

  return {
    id: newStored.id,
    content: newStored.content,
    createdAt: newStored.createdAt,
    replies: [],
  };
}

/**
 * 删除帖子（软删除，保留在本地 JSON 归档中不物理擦除）
 */
export async function deletePost(id: string): Promise<boolean> {
  if (!id) return false;
  const data = readTimelineFile();
  const target = data.posts.find((p) => p.id === id);
  if (!target) return false;

  target.deletedAt = new Date().toISOString();
  writeTimelineFile(data);
  return true;
}

/**
 * 回复帖子
 */
export async function createReply(
  postId: string,
  content: string,
): Promise<Reply | null> {
  const trimmed = typeof content === "string" ? content.trim() : "";
  if (!postId || !trimmed) return null;

  const data = readTimelineFile();
  const target = data.posts.find((p) => p.id === postId && !p.deletedAt);
  if (!target) return null;

  const now = new Date().toISOString();
  const newReply: StoredReply = {
    id: randomUUID(),
    postId,
    content: trimmed,
    createdAt: now,
    status: "published",
    deletedAt: null,
  };

  target.replies = target.replies ?? [];
  target.replies.push(newReply);
  writeTimelineFile(data);

  return {
    id: newReply.id,
    postId,
    content: newReply.content,
    createdAt: newReply.createdAt,
  };
}
