import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getPosts, createPost } from "@/lib/timeline/store";
import { isTimelineRequestUnsealed } from "@/lib/timeline/seal";

export async function GET() {
  if (!(await isTimelineRequestUnsealed())) {
    return NextResponse.json({ error: "动态已封印" }, { status: 403 });
  }
  const posts = await getPosts();
  return NextResponse.json(posts);
}

export async function POST(req: Request) {
  if (!(await isTimelineRequestUnsealed())) {
    return NextResponse.json({ error: "动态已封印" }, { status: 403 });
  }
  try {
    const { content } = await req.json();
    const post = await createPost(content);
    if (!post) {
      return NextResponse.json({ error: "发布失败或内容为空" }, { status: 400 });
    }
    revalidateTag("timeline-posts", "max");
    return NextResponse.json(post);
  } catch {
    return NextResponse.json({ error: "服务器异常" }, { status: 500 });
  }
}
