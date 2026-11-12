import { cacheLife, cacheTag } from "next/cache";
import { Post, Reply } from "./types";

/**
 * 权限判断预留钩子
 * 目前无需登录，返回 true；后续接入 auth session 后在此校验用户身份与白名单
 */
export function checkPermission(
  _action: "create_post" | "delete_post" | "reply",
  _context?: unknown
): boolean {
  // 预留位置：例如判断 session?.user?.email === process.env.PRIVATE_EMAIL
  return true;
}

// 内存后备存储（若未配置 Supabase 环境变量，或开发离线测试时无缝降级使用）
let memoryPosts: Post[] = [
  {
    id: "sample-1",
    content: "雪泥鸿爪，记些不必记住、但想留下的东西。\n今日初晴，风止，素笺微展。",
    createdAt: new Date().toISOString(),
    replies: [
      {
        id: "sample-rep-1",
        postId: "sample-1",
        content: "见字如面。",
        createdAt: new Date(Date.now() + 1000 * 60 * 5).toISOString(),
      },
    ],
  },
  {
    id: "sample-2",
    content: "独坐听雪，夜深忽梦少年事。",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    replies: [],
  },
];

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
const defaultUserId = process.env.DEFAULT_USER_ID || "4c41b9e8-3f77-47af-9173-ece7917a34b7";

async function getSupabase() {
  if (!isSupabaseConfigured) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(supabaseUrl!, supabaseKey!);
}

/**
 * 获取所有帖子及单层回复（按时间倒序，并行查询 + 服务端缓存）
 */
export async function getPosts(): Promise<Post[]> {
  "use cache";
  cacheTag("timeline-posts");
  cacheLife("hours");

  const supabase = await getSupabase();
  if (!supabase) {
    return [...memoryPosts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  try {
    // 连旧库：并行查询帖子与回复，减少一次串行往返
    const [postsRes, repliesRes] = await Promise.all([
      supabase
        .from("posts")
        .select("id, body, published_at, created_at")
        .is("deleted_at", null)
        .eq("status", "published")
        .order("published_at", { ascending: false }),
      supabase
        .from("post_replies")
        .select("id, post_id, body, published_at, created_at")
        .is("deleted_at", null)
        .order("created_at", { ascending: true }),
    ]);

    const { data: postsData, error: postsError } = postsRes;
    if (postsError || !postsData) {
      console.warn("读取 Supabase 帖子失败或受 RLS 限制，切换为后备演示数据:", postsError?.message);
      return memoryPosts;
    }

    const repliesMap: Record<string, Reply[]> = {};
    if (repliesRes.data) {
      for (const r of repliesRes.data) {
        if (!repliesMap[r.post_id]) repliesMap[r.post_id] = [];
        repliesMap[r.post_id].push({
          id: r.id,
          postId: r.post_id,
          content: r.body,
          createdAt: r.published_at || r.created_at,
        });
      }
    }

    return postsData.map((p) => ({
      id: p.id,
      content: p.body || "",
      createdAt: p.published_at || p.created_at,
      replies: repliesMap[p.id] || [],
    }));
  } catch (err) {
    console.warn("Supabase 查询异常:", err);
    return memoryPosts;
  }
}

/**
 * 新建帖子（留痕）
 */
export async function createPost(content: string): Promise<Post | null> {
  if (!checkPermission("create_post")) return null;
  const trimmed = content.trim();
  if (!trimmed) return null;

  const supabase = await getSupabase();
  if (!supabase) {
    const newPost: Post = {
      id: "local-" + Date.now().toString(36),
      content: trimmed,
      createdAt: new Date().toISOString(),
      replies: [],
    };
    memoryPosts.unshift(newPost);
    return newPost;
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("posts")
    .insert({
      user_id: defaultUserId,
      body: trimmed,
      status: "published",
      published_at: now,
    })
    .select("id, body, published_at")
    .single();

  if (error || !data) {
    // 若受 RLS 限制或无权限，写入内存保证无阻体验
    const fallback: Post = {
      id: "temp-" + Date.now().toString(36),
      content: trimmed,
      createdAt: now,
      replies: [],
    };
    memoryPosts.unshift(fallback);
    return fallback;
  }

  return {
    id: data.id,
    content: data.body,
    createdAt: data.published_at,
    replies: [],
  };
}

/**
 * 删除帖子（软删除）
 */
export async function deletePost(id: string): Promise<boolean> {
  if (!checkPermission("delete_post")) return false;

  const supabase = await getSupabase();
  if (!supabase) {
    memoryPosts = memoryPosts.filter((p) => p.id !== id);
    return true;
  }

  const { error } = await supabase
    .from("posts")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    memoryPosts = memoryPosts.filter((p) => p.id !== id);
    return true;
  }
  return true;
}

/**
 * 回复帖子
 */
export async function createReply(postId: string, content: string): Promise<Reply | null> {
  if (!checkPermission("reply")) return null;
  const trimmed = content.trim();
  if (!trimmed) return null;

  const supabase = await getSupabase();
  if (!supabase) {
    const newReply: Reply = {
      id: "local-rep-" + Date.now().toString(36),
      postId,
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    const target = memoryPosts.find((p) => p.id === postId);
    if (target) {
      target.replies = target.replies || [];
      target.replies.push(newReply);
    }
    return newReply;
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("post_replies")
    .insert({
      post_id: postId,
      user_id: defaultUserId,
      body: trimmed,
      status: "published",
      published_at: now,
    })
    .select("id, post_id, body, published_at")
    .single();

  if (error || !data) {
    const fallback: Reply = {
      id: "temp-rep-" + Date.now().toString(36),
      postId,
      content: trimmed,
      createdAt: now,
    };
    const target = memoryPosts.find((p) => p.id === postId);
    if (target) {
      target.replies = target.replies || [];
      target.replies.push(fallback);
    }
    return fallback;
  }

  return {
    id: data.id,
    postId: data.post_id,
    content: data.body,
    createdAt: data.published_at,
  };
}
