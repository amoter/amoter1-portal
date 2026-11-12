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
          freeTrialInfo?: { start: number; end: number } | null;
          br?: number;
        }>;
      }
    )?.data?.[0];

    if (!data?.url) {
      return NextResponse.json(
        { error: "当前歌曲暂无可用播放源（可能需要绑定网易云 VIP 账号）" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      url: data.url.replace(/^http:/, "https:"),
      isTrial: Boolean(data.freeTrialInfo),
      br: data.br || 128000,
    });
  } catch (err) {
    console.error("Netease song url error:", err);
    return NextResponse.json(
      { error: "获取播放地址失败，请稍后重试。" },
      { status: 500 }
    );
  }
}
