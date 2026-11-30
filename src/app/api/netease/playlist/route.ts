import { NextResponse } from "next/server";
import api from "@neteasecloudmusicapienhanced/api";
import { DEFAULT_PLAYLIST_ID, getNeteaseCookie } from "@/lib/netease";
import { canAccessModule } from "@/lib/seal/vault";

type RawTrack = {
  id: number;
  name: string;
  dt?: number;
  fee?: number;
  ar?: Array<{ name: string }>;
  al?: { name?: string; picUrl?: string };
};

export async function GET(request: Request) {
  if (!(await canAccessModule("sound"))) {
    return NextResponse.json({ error: "听雪已封印" }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim() || DEFAULT_PLAYLIST_ID;
    const cookie = await getNeteaseCookie();

    const [detailRes, accountRes] = await Promise.all([
      api.playlist_detail({ id, cookie }),
      cookie ? api.user_account({ cookie }).catch(() => null) : Promise.resolve(null),
    ]);

    const body = detailRes.body as {
      code?: number;
      playlist?: {
        id: number;
        name: string;
        coverImgUrl?: string;
        trackCount?: number;
        tracks?: RawTrack[];
      };
    };

    if (!body?.playlist) {
      return NextResponse.json(
        { error: "未获取到歌单内容，请检查歌单是否公开或稍后重试。" },
        { status: 502 }
      );
    }

    let rawTracks = body.playlist.tracks ?? [];
    if (rawTracks.length < (body.playlist.trackCount ?? 0)) {
      const allRes = await api
        .playlist_track_all({ id, limit: 100, offset: 0, cookie })
        .catch(() => null);
      const allSongs = (allRes?.body as { songs?: RawTrack[] } | undefined)?.songs;
      if (allSongs?.length) {
        rawTracks = allSongs;
      }
    }

    const accountBody = accountRes?.body as
      | { profile?: { nickname?: string; vipType?: number } | null }
      | undefined;

    const tracks = rawTracks.map((t) => ({
      id: String(t.id),
      name: t.name,
      artist: (t.ar ?? []).map((a) => a.name).join(" / ") || "未知音乐人",
      album: t.al?.name || "",
      cover: t.al?.picUrl ? `${t.al.picUrl.replace(/^http:/, "https:")}?param=180y180` : "",
      durationMs: t.dt ?? 0,
      isVip: t.fee === 1,
    }));

    return NextResponse.json({
      playlist: {
        id: String(body.playlist.id),
        name: body.playlist.name,
        cover: body.playlist.coverImgUrl?.replace(/^http:/, "https:") || "",
        trackCount: body.playlist.trackCount ?? tracks.length,
      },
      account: accountBody?.profile
        ? {
            loggedIn: true,
            nickname: accountBody.profile.nickname || "已绑定网易云",
            isVip: (accountBody.profile.vipType ?? 0) > 0,
          }
        : {
            loggedIn: Boolean(cookie),
            nickname: cookie ? "已绑定网易云" : "",
            isVip: false,
          },
      tracks,
    });
  } catch (err) {
    console.error("Netease playlist fetch error:", err);
    return NextResponse.json(
      { error: "拉取网易云歌单失败，请稍后重试。" },
      { status: 500 }
    );
  }
}
