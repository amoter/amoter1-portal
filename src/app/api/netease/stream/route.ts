import { NextResponse } from "next/server";
import api from "@neteasecloudmusicapienhanced/api";
import { getNeteaseCookie } from "@/lib/netease";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "缺少歌曲 ID" }, { status: 400 });
  }

  try {
    const cookie = await getNeteaseCookie();
    const res = await api.song_url({
      id,
      br: 320000,
      cookie,
    });

    const data = (
      res.body as {
        data?: Array<{
          url?: string | null;
        }>;
      }
    )?.data?.[0];

    if (!data?.url) {
      return NextResponse.json(
        { error: "当前歌曲暂无可用播放源" },
        { status: 404 }
      );
    }

    const cdnUrl = data.url.replace(/^http:/, "https:");
    const range = request.headers.get("range");
    const upstreamHeaders: Record<string, string> = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      Referer: "https://music.163.com/",
    };
    if (range) {
      upstreamHeaders["Range"] = range;
    }

    const upstream = await fetch(cdnUrl, {
      headers: upstreamHeaders,
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `音频源返回 ${upstream.status}` },
        { status: 502 }
      );
    }

    const headers = new Headers();
    const contentType = upstream.headers.get("content-type") || "audio/mpeg";
    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");
    const acceptRanges = upstream.headers.get("accept-ranges") || "bytes";

    headers.set("Content-Type", contentType);
    headers.set("Accept-Ranges", acceptRanges);
    if (contentLength) headers.set("Content-Length", contentLength);
    if (contentRange) headers.set("Content-Range", contentRange);
    headers.set("Cache-Control", "private, max-age=300");

    return new Response(upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch (err) {
    console.error("Netease stream error:", err);
    return NextResponse.json(
      { error: "音频流代理失败，请稍后重试。" },
      { status: 500 }
    );
  }
}
