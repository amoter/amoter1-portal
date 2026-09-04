import archiver from "archiver";
import { PassThrough, Readable } from "node:stream";
import { IMAGE_BUCKET } from "@/lib/timeline/constants";
import { apiError, requireApiContext } from "@/lib/timeline/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const context = await requireApiContext();
    const [postsResult, postImagesResult, repliesResult, replyImagesResult] = await Promise.all([
      context.supabase
        .from("posts")
        .select("*")
        .eq("user_id", context.user.id)
        .eq("status", "published")
        .order("published_at"),
      context.supabase
        .from("post_images")
        .select("*")
        .eq("user_id", context.user.id)
        .order("sort_order"),
      context.supabase
        .from("post_replies")
        .select("*")
        .eq("user_id", context.user.id)
        .eq("status", "published")
        .order("published_at"),
      context.supabase
        .from("reply_images")
        .select("*")
        .eq("user_id", context.user.id)
        .order("created_at"),
    ]);
    for (const result of [postsResult, postImagesResult, repliesResult, replyImagesResult]) {
      if (result.error) throw result.error;
    }
    const posts = postsResult.data ?? [];
    const postImages = postImagesResult.data ?? [];
    const replies = repliesResult.data ?? [];
    const replyImages = replyImagesResult.data ?? [];
    const exportedAt = new Date().toISOString();
    const manifest = {
      format: "amoter1-private-timeline",
      version: 1,
      exportedAt,
      timezone: "Asia/Shanghai",
      imageNote:
        "Images are the compressed WebP files stored by the portal; original uploads are not retained.",
      counts: {
        posts: posts.length,
        postImages: postImages.length,
        replies: replies.length,
        replyImages: replyImages.length,
      },
    };
    const data = {
      manifest,
      posts,
      postImages,
      replies,
      replyImages,
    };

    const output = new PassThrough();
    const archive = archiver("zip", { zlib: { level: 6 } });
    archive.pipe(output);
    archive.append(JSON.stringify(manifest, null, 2), { name: "manifest.json" });
    archive.append(JSON.stringify(data, null, 2), { name: "posts.json" });
    archive.append(
      "amoter1.com private timeline backup\n\nRestore data from posts.json and the images/ directory.\n",
      { name: "README.txt" },
    );

    void (async () => {
      try {
        const paths = [
          ...postImages.map((image) => image.storage_path),
          ...replyImages.map((image) => image.storage_path),
        ];
        for (const path of paths) {
          const { data: blob, error } = await context.supabase.storage
            .from(IMAGE_BUCKET)
            .download(path);
          if (error) throw error;
          archive.append(Buffer.from(await blob.arrayBuffer()), { name: `images/${path}` });
        }
        await archive.finalize();
      } catch (error) {
        archive.abort();
        output.destroy(error instanceof Error ? error : new Error("Export failed"));
      }
    })();

    const stamp = exportedAt.slice(0, 10);
    return new Response(Readable.toWeb(output) as ReadableStream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="amoter1-backup-${stamp}.zip"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
