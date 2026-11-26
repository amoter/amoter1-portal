"use client";

import { useEffect, useRef, useState } from "react";
import { type AmbientKey, useSite } from "@/components/site-providers";
import { SubpageShell } from "@/components/subpage-shell";

const AMBIENT_ITEMS: Array<{
  key: AmbientKey;
  title: string;
}> = [
  { key: "snow", title: "素雪微风" },
  { key: "fire", title: "红泥炉火" },
  { key: "rain", title: "空山夜雨" },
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

  const activeAmbients = AMBIENT_ITEMS.filter(
    (item) => ambient[item.key].enabled,
  );

  return (
    <SubpageShell
      contentWidth="narrow"
      footerLabel="听雪"
      actions={
        <button
          type="button"
          onClick={qrOpen ? closeQrModal : openQrModal}
          className={`cursor-pointer font-serif-cn text-xs tracking-[0.2em] transition-colors ${
            qrOpen
              ? "text-[#a8382b]"
              : "text-(--fg-muted) hover:text-(--fg-ink)"
          }`}
        >
          {account?.loggedIn ? "网易云" : "绑定网易云"}
        </button>
      }
    >
      {/* 网易云扫码 / 账号抽屉 */}
      {qrOpen && (
        <section className="text-safe-zone fade-in mb-6 flex flex-col items-center gap-3 border-b border-(--line-subtle) pb-6 text-center">
          {account?.loggedIn && (
            <p className="font-serif-cn text-xs tracking-[0.16em] text-(--fg-muted)">
              已绑定：{account.nickname}
              {account.isVip ? " · 黑胶" : ""}
            </p>
          )}
          {qrImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrImg}
              alt="网易云音乐扫码登录"
              width={176}
              height={176}
              className="border border-(--line-subtle)"
            />
          ) : (
            <div className="flex h-[176px] w-[176px] items-center justify-center border border-(--line-subtle) font-serif-cn text-xs text-(--fg-muted)">
              加载中…
            </div>
          )}
          <p className="font-serif-cn text-xs tracking-wider text-(--fg-ink)">
            {qrStatus}
          </p>
          <div className="flex items-center gap-5 font-serif-cn text-xs tracking-[0.16em]">
            <button
              type="button"
              onClick={openQrModal}
              className="cursor-pointer text-[#a8382b] hover:underline"
            >
              刷新
            </button>
            <button
              type="button"
              onClick={closeQrModal}
              className="cursor-pointer text-(--fg-muted) hover:text-(--fg-ink)"
            >
              收起
            </button>
          </div>
        </section>
      )}

      {/* 一行白噪音轻开关，点亮后才展开对应细音量条 */}
      <section className="text-safe-zone fade-in d1 border-b border-(--line-subtle) pb-6">
        <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
          {AMBIENT_ITEMS.map((item) => {
            const state = ambient[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleAmbient(item.key)}
                className="inline-flex cursor-pointer items-center gap-2.5 text-left"
              >
                <span
                  className={`h-2 w-2 rounded-full transition-transform ${
                    state.enabled
                      ? "scale-110 bg-[#a8382b]"
                      : "border border-(--fg-muted)/50"
                  }`}
                />
                <span
                  className={`font-serif-cn text-[15px] tracking-[0.16em] transition-colors ${
                    state.enabled
                      ? "text-[#a8382b]"
                      : "text-(--fg-ink)/80 hover:text-(--fg-ink)"
                  }`}
                >
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>

        {activeAmbients.length > 0 && (
          <div className="mt-4 space-y-2.5">
            {activeAmbients.map((item) => (
              <div key={item.key} className="flex items-center gap-4">
                <span className="w-16 shrink-0 font-serif-cn text-xs tracking-[0.12em] text-(--fg-muted)">
                  {item.title}
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={ambient[item.key].volume}
                  aria-label={`${item.title}音量`}
                  onChange={(e) =>
                    setAmbientVolume(item.key, Number(e.target.value))
                  }
                  className="h-1 w-40 cursor-pointer accent-[#a8382b] sm:w-52"
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 当前播控栏（纯文字，无边框） */}
      <section className="text-safe-zone fade-in d1 flex flex-wrap items-center justify-between gap-4 border-b border-(--line-subtle) py-6">
        <div className="min-w-0 flex-1">
          <div className="truncate font-serif-cn text-[17px] tracking-[0.08em] text-(--fg-ink)">
            {currentTrack ? currentTrack.name : "选一首曲子"}
          </div>
          <div className="mt-1 truncate font-serif-cn text-xs text-(--fg-muted)">
            {isLoadingTrack
              ? "正在获取音源…"
              : playError
                ? playError
                : currentTrack
                  ? currentTrack.artist
                  : "切回主页或动态仍可续播"}
          </div>
        </div>

        <div className="flex items-center gap-5 font-serif-cn text-xs tracking-[0.16em]">
          <button
            type="button"
            onClick={prevTrack}
            className="cursor-pointer text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
          >
            上一首
          </button>
          <button
            type="button"
            onClick={togglePlayPause}
            className="cursor-pointer text-[#a8382b] transition-opacity hover:opacity-80"
          >
            {isPlaying ? "暂停" : "播放"}
          </button>
          <button
            type="button"
            onClick={nextTrack}
            className="cursor-pointer text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
          >
            下一首
          </button>
          {currentTrack && (
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={musicVolume}
              aria-label="音乐音量"
              onChange={(e) => setMusicVolume(Number(e.target.value))}
              className="hidden h-1 w-16 cursor-pointer accent-[#a8382b] sm:block"
            />
          )}
        </div>
      </section>

      {/* 曲目列表 */}
      <section className="text-safe-zone fade-in d2 pt-5">
        {playlist && (
          <div className="mb-2 flex items-baseline justify-between font-serif-cn text-xs tracking-[0.14em] text-(--fg-muted)/75">
            <span>《{playlist.name}》</span>
            <span>{tracks.length} 首</span>
          </div>
        )}

        {loadingPlaylist && tracks.length === 0 ? (
          <p className="py-10 text-center font-serif-cn text-sm text-(--fg-muted)">
            正在读取歌单…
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
          <ul className="max-h-[420px] divide-y divide-(--line-subtle)/50 overflow-y-auto pr-1">
            {tracks.map((track, idx) => {
              const active = currentTrack?.id === track.id;
              return (
                <li key={track.id}>
                  <button
                    type="button"
                    onClick={() => void playTrack(track)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 py-3 text-left transition-colors hover:opacity-80"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`w-6 shrink-0 font-serif-cn text-xs ${
                          active ? "text-[#a8382b]" : "text-(--fg-muted)/60"
                        }`}
                      >
                        {active && isPlaying
                          ? "●"
                          : String(idx + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={`truncate font-serif-cn text-[14.5px] tracking-wide ${
                          active ? "text-[#a8382b]" : "text-(--fg-ink)/90"
                        }`}
                      >
                        {track.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-4 font-serif-cn text-xs text-(--fg-muted)/75">
                      <span className="hidden max-w-[140px] truncate sm:inline">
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
    </SubpageShell>
  );
}
