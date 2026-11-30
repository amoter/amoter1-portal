"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type ThemeMode = "day" | "night";
export type AmbientKey = "snow" | "fire" | "rain";

export interface NeteaseTrack {
  id: string;
  name: string;
  artist: string;
  album: string;
  cover: string;
  durationMs: number;
  isVip: boolean;
}

export interface NeteasePlaylistInfo {
  id: string;
  name: string;
  cover: string;
  trackCount: number;
}

export interface NeteaseAccountInfo {
  loggedIn: boolean;
  nickname: string;
  isVip: boolean;
}

type AmbientChannelState = {
  enabled: boolean;
  volume: number; // 0 ~ 1
};

type SiteContextValue = {
  theme: ThemeMode;
  toggleTheme: () => void;
  ambient: Record<AmbientKey, AmbientChannelState>;
  toggleAmbient: (key: AmbientKey) => void;
  setAmbientVolume: (key: AmbientKey, volume: number) => void;
  playlist: NeteasePlaylistInfo | null;
  account: NeteaseAccountInfo | null;
  tracks: NeteaseTrack[];
  loadingPlaylist: boolean;
  playlistError: string | null;
  refreshPlaylist: () => Promise<void>;
  currentTrack: NeteaseTrack | null;
  isPlaying: boolean;
  isLoadingTrack: boolean;
  playError: string | null;
  musicVolume: number;
  setMusicVolume: (vol: number) => void;
  playTrack: (track: NeteaseTrack) => Promise<void>;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
};

const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite must be used inside SiteProviders");
  return ctx;
}

type AmbientNodes = {
  gain: GainNode;
  stop: () => void;
};

function createWhiteNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // 温和粉红/布朗滤波，减少刺耳高频
    lastOut = (lastOut + 0.04 * white) / 1.04;
    data[i] = lastOut * 3.2;
  }
  return buffer;
}

function FloatingMiniBar({
  isPlaying,
  anyAmbientActive,
  currentTrackName,
  togglePlayPause,
}: {
  isPlaying: boolean;
  anyAmbientActive: boolean;
  currentTrackName?: string;
  togglePlayPause: () => void;
}) {
  const pathname = usePathname();
  const showMiniBar =
    pathname !== "/sound" &&
    pathname !== "/login" &&
    (isPlaying || anyAmbientActive);

  if (!showMiniBar) return null;

  return (
    <div className="fixed right-5 bottom-14 z-40 flex items-center gap-3 rounded-xs border border-(--line-subtle) bg-(--bg-card) px-3.5 py-2 text-xs text-(--fg-ink) shadow-xs backdrop-blur-sm sm:right-8 sm:bottom-16">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#a8382b]" />
      <Link
        href="/sound"
        className="max-w-[160px] truncate font-serif-cn tracking-wider hover:text-[#a8382b]"
      >
        {isPlaying && currentTrackName ? currentTrackName : "寒窗天籁 · 听雪中"}
      </Link>
      {isPlaying && (
        <button
          type="button"
          onClick={togglePlayPause}
          className="cursor-pointer text-(--fg-muted) hover:text-(--fg-ink)"
          title="暂停"
        >
          暂停
        </button>
      )}
    </div>
  );
}

export function SiteProviders({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("day");

  const [ambient, setAmbient] = useState<Record<AmbientKey, AmbientChannelState>>({
    snow: { enabled: false, volume: 0.5 },
    fire: { enabled: false, volume: 0.45 },
    rain: { enabled: false, volume: 0.45 },
  });

  const [playlist, setPlaylist] = useState<NeteasePlaylistInfo | null>(null);
  const [account, setAccount] = useState<NeteaseAccountInfo | null>(null);
  const [tracks, setTracks] = useState<NeteaseTrack[]>([]);
  const [loadingPlaylist, setLoadingPlaylist] = useState(false);
  const [playlistError, setPlaylistError] = useState<string | null>(null);

  const [currentTrack, setCurrentTrack] = useState<NeteaseTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingTrack, setIsLoadingTrack] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);
  const [musicVolume, setMusicVolumeState] = useState(0.75);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ambientNodesRef = useRef<Partial<Record<AmbientKey, AmbientNodes>>>({});

  const syncNativeTheme = useCallback((mode: ThemeMode) => {
    try {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute("content", mode === "night" ? "#18191d" : "#f5f3ef");
      }
      const bridge = (
        window as Window & {
          AmoterBridge?: { setTheme?: (theme: string) => void };
        }
      ).AmoterBridge;
      bridge?.setTheme?.(mode);
    } catch {
      // ignore
    }
  }, []);

  // 初始化主题
  useIsomorphicLayoutEffect(() => {
    try {
      const saved = localStorage.getItem("amoter_theme");
      const initial: ThemeMode = saved === "night" ? "night" : "day";
      if (initial === "night") {
        setTheme("night");
        document.documentElement.dataset.theme = "night";
      }
      syncNativeTheme(initial);
    } catch {
      // ignore
    }
  }, [syncNativeTheme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "day" ? "night" : "day";
      if (next === "night") {
        document.documentElement.dataset.theme = "night";
      } else {
        delete document.documentElement.dataset.theme;
      }
      try {
        localStorage.setItem("amoter_theme", next);
      } catch {
        // ignore
      }
      syncNativeTheme(next);
      return next;
    });
  }, [syncNativeTheme]);

  // 初始化持久化 <audio>
  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    el.volume = 0.75;
    audioElRef.current = el;

    const onPlay = () => {
      setIsPlaying(true);
      setIsLoadingTrack(false);
    };
    const onCanPlay = () => setIsLoadingTrack(false);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      setIsPlaying(false);
      setIsLoadingTrack(false);
      setPlayError("当前歌曲暂无可用音源或已下架");
    };

    el.addEventListener("play", onPlay);
    el.addEventListener("canplay", onCanPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("error", onError);

    return () => {
      el.removeEventListener("play", onPlay);
      el.removeEventListener("canplay", onCanPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("error", onError);
      el.pause();
    };
  }, []);

  const getOrCreateAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => null);
    }
    return audioCtxRef.current;
  }, []);

  const startAmbientChannel = useCallback(
    (key: AmbientKey, volume: number) => {
      const ctx = getOrCreateAudioCtx();
      if (ambientNodesRef.current[key]) return;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(
        volume * 0.45,
        ctx.currentTime + 0.6
      );
      masterGain.connect(ctx.destination);

      const noiseBuffer = createWhiteNoiseBuffer(ctx, 4);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      let crackleTimer: number | null = null;

      if (key === "snow") {
        // 素雪微风：柔和低通 + 缓慢 LFO 呼吸起伏
        filter.type = "lowpass";
        filter.frequency.value = 460;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 180;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        src.connect(filter);
        filter.connect(masterGain);
        src.start();
        ambientNodesRef.current[key] = {
          gain: masterGain,
          stop: () => {
            try {
              src.stop();
              lfo.stop();
            } catch {}
          },
        };
      } else if (key === "rain") {
        // 空山夜雨：带通中高频细雨声
        filter.type = "bandpass";
        filter.frequency.value = 1150;
        filter.Q.value = 0.6;
        src.connect(filter);
        filter.connect(masterGain);
        src.start();
        ambientNodesRef.current[key] = {
          gain: masterGain,
          stop: () => {
            try {
              src.stop();
            } catch {}
          },
        };
      } else {
        // 红泥炉火：低频温暖轰鸣 + 随机噼啪声
        filter.type = "lowpass";
        filter.frequency.value = 240;
        src.connect(filter);
        filter.connect(masterGain);
        src.start();

        crackleTimer = window.setInterval(() => {
          if (Math.random() > 0.52) return;
          const burst = ctx.createBufferSource();
          const bLen = Math.floor(ctx.sampleRate * (0.012 + Math.random() * 0.02));
          const buf = ctx.createBuffer(1, bLen, ctx.sampleRate);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < bLen; i++) {
            ch[i] = (Math.random() * 2 - 1) * Math.exp((-i / bLen) * 5);
          }
          burst.buffer = buf;
          const hp = ctx.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.value = 1600 + Math.random() * 1400;
          const g = ctx.createGain();
          g.gain.value = 0.35 + Math.random() * 0.45;
          burst.connect(hp);
          hp.connect(g);
          g.connect(masterGain);
          burst.start();
        }, 260);

        ambientNodesRef.current[key] = {
          gain: masterGain,
          stop: () => {
            try {
              src.stop();
            } catch {}
            if (crackleTimer !== null) window.clearInterval(crackleTimer);
          },
        };
      }
    },
    [getOrCreateAudioCtx]
  );

  const stopAmbientChannel = useCallback((key: AmbientKey) => {
    const node = ambientNodesRef.current[key];
    if (!node) return;
    delete ambientNodesRef.current[key];
    const ctx = audioCtxRef.current;
    if (ctx) {
      node.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      window.setTimeout(() => {
        node.stop();
        node.gain.disconnect();
      }, 380);
    } else {
      node.stop();
    }
  }, []);

  const toggleAmbient = useCallback(
    (key: AmbientKey) => {
      setAmbient((prev) => {
        const nextEnabled = !prev[key].enabled;
        if (nextEnabled) {
          startAmbientChannel(key, prev[key].volume);
        } else {
          stopAmbientChannel(key);
        }
        return {
          ...prev,
          [key]: { ...prev[key], enabled: nextEnabled },
        };
      });
    },
    [startAmbientChannel, stopAmbientChannel]
  );

  const setAmbientVolume = useCallback((key: AmbientKey, volume: number) => {
    setAmbient((prev) => ({
      ...prev,
      [key]: { ...prev[key], volume },
    }));
    const node = ambientNodesRef.current[key];
    const ctx = audioCtxRef.current;
    if (node && ctx) {
      node.gain.gain.setTargetAtTime(volume * 0.45, ctx.currentTime, 0.08);
    }
  }, []);

  const refreshPlaylist = useCallback(async () => {
    setLoadingPlaylist(true);
    setPlaylistError(null);
    try {
      const res = await fetch("/api/netease/playlist", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as {
        playlist?: NeteasePlaylistInfo;
        account?: NeteaseAccountInfo;
        tracks?: NeteaseTrack[];
        error?: string;
      } | null;
      if (!res.ok || !data?.tracks) {
        setPlaylistError(data?.error || "未能读取歌单");
        return;
      }
      setPlaylist(data.playlist ?? null);
      setAccount(data.account ?? null);
      setTracks(data.tracks);
    } catch {
      setPlaylistError("请求网易云歌单失败");
    } finally {
      setLoadingPlaylist(false);
    }
  }, []);

  const playTrack = useCallback(async (track: NeteaseTrack) => {
    const el = audioElRef.current;
    if (!el) return;
    setCurrentTrack(track);
    setIsLoadingTrack(true);
    setPlayError(null);

    try {
      el.src = `/api/netease/stream?id=${encodeURIComponent(track.id)}`;
      await el.play();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.toLowerCase().includes("notallowed")) {
        setPlayError("浏览器拦截了播放，请再点一下「播放」");
      } else {
        setPlayError("当前歌曲无法播放，请换一首试试");
      }
      setIsLoadingTrack(false);
    }
  }, []);

  const togglePlayPause = useCallback(() => {
    const el = audioElRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
    } else if (el.src) {
      el.play().catch(() => null);
    } else if (tracks.length > 0) {
      void playTrack(tracks[0]);
    }
  }, [isPlaying, tracks, playTrack]);

  const nextTrack = useCallback(() => {
    if (tracks.length === 0) return;
    if (!currentTrack) {
      void playTrack(tracks[0]);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    const next = tracks[(idx + 1) % tracks.length];
    void playTrack(next);
  }, [tracks, currentTrack, playTrack]);

  const prevTrack = useCallback(() => {
    if (tracks.length === 0) return;
    if (!currentTrack) {
      void playTrack(tracks[0]);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    const prev = tracks[(idx - 1 + tracks.length) % tracks.length];
    void playTrack(prev);
  }, [tracks, currentTrack, playTrack]);

  // 自动连播下一首
  useEffect(() => {
    const el = audioElRef.current;
    if (!el) return;
    const onEnded = () => nextTrack();
    el.addEventListener("ended", onEnded);
    return () => el.removeEventListener("ended", onEnded);
  }, [nextTrack]);

  const setMusicVolume = useCallback((vol: number) => {
    setMusicVolumeState(vol);
    if (audioElRef.current) {
      audioElRef.current.volume = vol;
    }
  }, []);

  const anyAmbientActive =
    ambient.snow.enabled || ambient.fire.enabled || ambient.rain.enabled;

  return (
    <SiteContext.Provider
      value={{
        theme,
        toggleTheme,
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
      }}
    >
      {children}

      {/* 跨页面悬浮微播控条（仅在播放中且不在 /sound 页时浮现） */}
      <Suspense fallback={null}>
        <FloatingMiniBar
          isPlaying={isPlaying}
          anyAmbientActive={anyAmbientActive}
          currentTrackName={currentTrack?.name}
          togglePlayPause={togglePlayPause}
        />
      </Suspense>
    </SiteContext.Provider>
  );
}
