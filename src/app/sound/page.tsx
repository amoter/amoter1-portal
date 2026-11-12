"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SeasonToggle } from "@/components/season-toggle";
import { type AmbientKey, useSite } from "@/components/site-providers";
import { SnowCanvas } from "@/components/snow-canvas";
import { Wordmark } from "@/components/wordmark";

const AMBIENT_ITEMS: Array<{
  key: AmbientKey;
  title: string;
  desc: string;
}> = [
  { key: "snow", title: "素雪微风", desc: "寒风过窗，细雪落阶" },
  { key: "fire", title: "红泥炉火", desc: "炭火微温，偶有轻爆" },
  { key: "rain", title: "空山夜雨", desc: "檐下滴水，万籁俱寂" },
];

function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function SoundPage() {
  const {
    ambient,
    toggleAmbient,
    setAmbientVolume,
    playlist,
    account,
    tracks,
    loadingPlaylist,
    playlistError,
    refreshPlaylist,
    currentTrack,
    isPlaying,
    isLoadingTrack,
    playError,
    musicVolume,
    setMusicVolume,
    playTrack,
    togglePlayPause,
    nextTrack,
    prevTrack,
  } = useSite();

  const [qrOpen, setQrOpen] = useState(false);
  const [qrImg, setQrImg] = useState<string | null>(null);
  const [qrStatus, setQrStatus] = useState<string>("");
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (tracks.length === 0 && !loadingPlaylist) {
      void refreshPlaylist();
    }
  }, [tracks.length, loadingPlaylist, refreshPlaylist]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
      }
    };
  }, []);

  async function openQrModal() {
    setQrOpen(true);
    setQrImg(null);
    setQrStatus("正在生成二维码…");
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
    }

    try {
      const res = await fetch("/api/netease/qr", { cache: "no-store" });
      const data = (await res.json()) as {
        unikey?: string;
        qrDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.unikey || !data.qrDataUrl) {
        setQrStatus(data.error || "生成失败，请重试");
        return;
      }

      setQrImg(data.qrDataUrl);
      setQrStatus("请用手机网易云音乐 APP 扫一扫");
      const key = data.unikey;

      pollTimerRef.current = window.setInterval(async () => {
        const checkRes = await fetch("/api/netease/qr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key }),
        }).catch(() => null);
        if (!checkRes) return;
        const check = (await checkRes.json().catch(() => ({}))) as {
          code?: number;
          nickname?: string;
        };

        if (check.code === 802) {
          setQrStatus("已扫码，请在手机上点击确认登录…");
        } else if (check.code === 803) {
          if (pollTimerRef.current !== null) {
            window.clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
          setQrStatus(`绑定成功（${check.nickname || "已登录"}）`);
          setQrOpen(false);
          void refreshPlaylist();
        } else if (check.code === 800) {
          if (pollTimerRef.current !== null) {
            window.clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
          setQrStatus("二维码已过期，请点击重新生成");
        }
      }, 2200);
    } catch {
      setQrStatus("网络异常，请重试");
    }
  }

  function closeQrModal() {
    setQrOpen(false);
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }

  return (
    <main className="relative min-h-dvh select-none overflow-x-hidden">
      <SnowCanvas />

      <div className="pointer-events-none relative z-10 mx-auto flex min-h-dvh max-w-[960px] flex-col px-6 py-8 sm:px-12 sm:py-10">
        {/* 顶栏 */}
        <header className="fade-in flex items-center justify-between border-b border-(--line-subtle) pb-4">
          <div className="pointer-events-auto">
            <Wordmark href="/" />
          </div>
          <div className="flex items-center gap-5">
            <SeasonToggle />
            <Link
              href="/"
              className="text-safe-zone pointer-events-auto font-serif-cn text-xs tracking-[0.2em] text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
            >
              返回主页
            </Link>
          </div>
        </header>

        {/* 主体 */}
        <div className="pointer-events-auto my-8 space-y-10">
          {/* 一 · 寒窗天籁（白噪音混音） */}
          <section className="text-safe-zone border border-(--line-subtle) bg-(--bg-card) p-6 backdrop-blur-[2px] transition-colors duration-300 sm:p-8">
            <div className="flex items-baseline justify-between border-b border-(--line-subtle) pb-3">
              <h1 className="font-serif-cn text-lg tracking-[0.22em] text-(--fg-ink)">
                一 · 寒窗天籁
              </h1>
              <span className="font-serif-cn text-xs tracking-[0.16em] text-(--fg-muted)">
                可自由叠加混音 · 切页不断连
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {AMBIENT_ITEMS.map((item) => {
                const state = ambient[item.key];
                return (
                  <div
                    key={item.key}
                    className={`border p-4 transition-colors ${
                      state.enabled
                        ? "border-[#a8382b]/60 bg-[#a8382b]/5"
                        : "border-(--line-subtle)"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleAmbient(item.key)}
                      className="flex w-full cursor-pointer items-center justify-between text-left"
                    >
                      <div>
                        <div className="font-serif-cn text-base tracking-[0.16em] text-(--fg-ink)">
                          {item.title}
                        </div>
                        <div className="mt-1 font-serif-cn text-xs text-(--fg-muted)">
                          {item.desc}
                        </div>
                      </div>
                      <span
                        className={`h-2.5 w-2.5 rounded-full transition-transform ${
                          state.enabled
                            ? "scale-110 bg-[#a8382b]"
                            : "border border-(--fg-muted)/50"
                        }`}
                      />
                    </button>

                    <div className="mt-4 flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={state.volume}
                        aria-label={`${item.title}音量`}
                        onChange={(e) =>
                          setAmbientVolume(item.key, Number(e.target.value))
                        }
                        className="h-1 w-full cursor-pointer accent-[#a8382b]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 二 · 私享曲匣（网易云歌单） */}
          <section className="text-safe-zone border border-(--line-subtle) bg-(--bg-card) p-6 backdrop-blur-[2px] transition-colors duration-300 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--line-subtle) pb-3">
              <div className="flex items-baseline gap-3">
                <h2 className="font-serif-cn text-lg tracking-[0.22em] text-(--fg-ink)">
                  二 · 私享曲匣
                </h2>
                {playlist && (
                  <span className="font-serif-cn text-xs tracking-wider text-(--fg-muted)">
                    《{playlist.name}》· {tracks.length} 首
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {account?.loggedIn ? (
                  <span className="rounded-xs border border-[#a8382b]/40 px-2 py-0.5 font-serif-cn text-[11px] tracking-wider text-[#a8382b]">
                    {account.nickname}
                    {account.isVip ? " · 黑胶" : ""}
                  </span>
                ) : (
                  <span className="font-serif-cn text-[11px] text-(--fg-muted)">
                    未绑定账号（部分 VIP 曲目仅试听）
                  </span>
                )}
                <button
                  type="button"
                  onClick={openQrModal}
                  className="cursor-pointer border border-(--line-subtle) px-2.5 py-1 font-serif-cn text-xs tracking-wider text-(--fg-ink) transition-colors hover:border-[#a8382b] hover:text-[#a8382b]"
                >
                  {account?.loggedIn ? "重绑网易云" : "扫码绑定网易云"}
                </button>
              </div>
            </div>

            {/* 扫码弹窗区 */}
            {qrOpen && (
              <div className="mt-5 flex flex-col items-center gap-3 border border-(--line-subtle) p-5 text-center">
                {qrImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrImg}
                    alt="网易云音乐扫码登录"
                    width={190}
                    height={190}
                    className="border border-(--line-subtle)"
                  />
                ) : (
                  <div className="flex h-[190px] w-[190px] items-center justify-center border border-(--line-subtle) font-serif-cn text-xs text-(--fg-muted)">
                    加载中…
                  </div>
                )}
                <p className="font-serif-cn text-xs tracking-wider text-(--fg-ink)">
                  {qrStatus}
                </p>
                <div className="flex items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={openQrModal}
                    className="cursor-pointer text-[#a8382b] hover:underline"
                  >
                    刷新二维码
                  </button>
                  <button
                    type="button"
                    onClick={closeQrModal}
                    className="cursor-pointer text-(--fg-muted) hover:text-(--fg-ink)"
                  >
                    收起
                  </button>
                </div>
              </div>
            )}

            {/* 当前播控栏 */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-b border-(--line-subtle) pb-4">
              <div className="min-w-0 flex-1">
                <div className="truncate font-serif-cn text-base tracking-wider text-(--fg-ink)">
                  {currentTrack ? currentTrack.name : "点击下方曲目开始聆听"}
                </div>
                <div className="mt-0.5 truncate font-serif-cn text-xs text-(--fg-muted)">
                  {isLoadingTrack
                    ? "正在获取音源…"
                    : playError
                      ? playError
                      : currentTrack
                        ? currentTrack.artist
                        : "支持后台播放，切回主页或动态页依然续播"}
                </div>
              </div>

              <div className="flex items-center gap-3 font-serif-cn text-xs">
                <button
                  type="button"
                  onClick={prevTrack}
                  className="cursor-pointer border border-(--line-subtle) px-2.5 py-1 text-(--fg-muted) hover:text-(--fg-ink)"
                >
                  上一首
                </button>
                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="cursor-pointer border border-[#a8382b]/60 px-3.5 py-1 text-[#a8382b] transition-colors hover:bg-[#a8382b] hover:text-[#f5f3ef]"
                >
                  {isPlaying ? "暂停" : "播放"}
                </button>
                <button
                  type="button"
                  onClick={nextTrack}
                  className="cursor-pointer border border-(--line-subtle) px-2.5 py-1 text-(--fg-muted) hover:text-(--fg-ink)"
                >
                  下一首
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={musicVolume}
                  aria-label="音乐音量"
                  onChange={(e) => setMusicVolume(Number(e.target.value))}
                  className="ml-2 hidden h-1 w-20 cursor-pointer accent-[#a8382b] sm:block"
                />
              </div>
            </div>

            {/* 曲目列表 */}
            {loadingPlaylist && tracks.length === 0 ? (
              <p className="py-10 text-center font-serif-cn text-sm text-(--fg-muted)">
                正在读取网易云歌单…
              </p>
            ) : playlistError ? (
              <div className="py-10 text-center font-serif-cn text-sm text-[#a8382b]">
                {playlistError}
                <button
                  type="button"
                  onClick={() => void refreshPlaylist()}
                  className="ml-3 cursor-pointer underline"
                >
                  重试
                </button>
              </div>
            ) : (
              <ul className="mt-2 max-h-[380px] divide-y divide-(--line-subtle)/60 overflow-y-auto pr-1">
                {tracks.map((track, idx) => {
                  const active = currentTrack?.id === track.id;
                  return (
                    <li key={track.id}>
                      <button
                        type="button"
                        onClick={() => void playTrack(track)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-4 px-2 py-3 text-left transition-colors hover:bg-(--fg-ink)/5 ${
                          active ? "bg-(--fg-ink)/5" : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`w-6 shrink-0 font-serif-cn text-xs ${
                              active
                                ? "text-[#a8382b]"
                                : "text-(--fg-muted)/70"
                            }`}
                          >
                            {active && isPlaying
                              ? "●"
                              : String(idx + 1).padStart(2, "0")}
                          </span>
                          <span
                            className={`truncate font-serif-cn text-sm tracking-wide ${
                              active ? "text-[#a8382b]" : "text-(--fg-ink)"
                            }`}
                          >
                            {track.name}
                          </span>
                          {track.isVip && (
                            <span className="shrink-0 rounded-xs border border-[#a8382b]/35 px-1 py-0.2 text-[10px] text-[#a8382b]/85">
                              VIP
                            </span>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-4 font-serif-cn text-xs text-(--fg-muted)">
                          <span className="hidden max-w-[160px] truncate sm:inline">
                            {track.artist}
                          </span>
                          <span className="tabular-nums opacity-70">
                            {formatDuration(track.durationMs)}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
