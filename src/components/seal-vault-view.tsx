"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SealGateScreen } from "@/components/seal-gate-screen";
import { useSite } from "@/components/site-providers";
import { SubpageShell } from "@/components/subpage-shell";
import {
  SITE_MODULES,
  type SealStateMap,
  type SiteModuleKey,
} from "@/lib/seal/modules";

interface NodePhysics {
  key: SiteModuleKey;
  index: number;
  angle: number;
  p: number; // 0 = 外轨（显），1 = 内环（封）
  vel: number;
}

interface RippleEffect {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  isSeal: boolean;
}

function getRadii(w: number, h: number) {
  const isCompact = w < 560;
  const minSide = Math.min(w, h);
  if (isCompact) {
    const rOuter = Math.max(114, Math.min(132, minSide * 0.365));
    const rInner = Math.round(rOuter * 0.74);
    return {
      cx: w / 2,
      cy: h / 2,
      rOuter,
      rInner,
      hubRadius: 29,
      sealedRadius: 26,
      isCompact,
    };
  }
  const rOuter = Math.max(172, Math.min(206, minSide * 0.39));
  const rInner = Math.round(rOuter * 0.72);
  return {
    cx: w / 2,
    cy: h / 2,
    rOuter,
    rInner,
    hubRadius: 38,
    sealedRadius: 33,
    isCompact,
  };
}

export function SealVaultView({
  initialUnlocked,
  initialState,
}: {
  initialUnlocked: boolean;
  initialState: SealStateMap;
}) {
  const router = useRouter();
  const { theme } = useSite();

  const [unlocked, setUnlocked] = useState(initialUnlocked);
  const [sealState, setSealState] = useState<SealStateMap>(initialState);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nodeBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const sealStateRef = useRef<SealStateMap>(initialState);
  const themeRef = useRef(theme);

  const physicsRef = useRef<NodePhysics[]>(
    SITE_MODULES.map((m, i) => ({
      key: m.key,
      index: i,
      angle: -Math.PI / 2 + (i * Math.PI * 2) / SITE_MODULES.length,
      p: initialState[m.key] ? 1 : 0,
      vel: 0,
    })),
  );
  const ripplesRef = useRef<RippleEffect[]>([]);

  const reqSeqRef = useRef<Partial<Record<SiteModuleKey, number>>>({});
  const allSeqRef = useRef(0);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cascadeTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    sealStateRef.current = sealState;
  }, [sealState]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      cascadeTimersRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  const scheduleQuietRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      router.refresh();
    }, 700);
  }, [router]);

  const spawnEffect = useCallback(
    (x: number, y: number, toSealed: boolean, compact: boolean) => {
      ripplesRef.current.push({
        x,
        y,
        r: compact ? 18 : 24,
        maxR: compact ? 54 : 74,
        alpha: 0.45,
        isSeal: toSealed,
      });
    },
    [],
  );

  const triggerNodeEffect = useCallback(
    (index: number, toSealed: boolean) => {
      const wrap = wrapRef.current;
      const node = physicsRef.current[index];
      if (!wrap || !node) return;
      const rect = wrap.getBoundingClientRect();
      const { cx, cy, rOuter, rInner, isCompact } = getRadii(
        rect.width,
        rect.height,
      );
      const curR = rOuter + (rInner - rOuter) * node.p;
      spawnEffect(
        cx + Math.cos(node.angle) * curR,
        cy + Math.sin(node.angle) * curR,
        toSealed,
        isCompact,
      );
    },
    [spawnEffect],
  );

  const toggleModule = useCallback(
    async (index: number) => {
      const mod = SITE_MODULES[index];
      if (!mod) return;
      const key = mod.key;
      const prevValue = sealStateRef.current[key];
      const nextValue = !prevValue;

      const seq = (reqSeqRef.current[key] ?? 0) + 1;
      reqSeqRef.current[key] = seq;

      setErrorMsg(null);
      setSealState((prev) => {
        const next = { ...prev, [key]: nextValue };
        sealStateRef.current = next;
        return next;
      });
      triggerNodeEffect(index, nextValue);

      try {
        const res = await fetch("/api/seal/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ module: key, sealed: nextValue }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          state?: SealStateMap;
          error?: string;
        } | null;

        if (reqSeqRef.current[key] !== seq) return;

        if (!res.ok || !data?.ok || !data.state) {
          setSealState((prev) => ({ ...prev, [key]: prevValue }));
          if (res.status === 403) {
            setUnlocked(false);
            return;
          }
          setErrorMsg(data?.error || "操作失败，请重试。");
          return;
        }

        const confirmed = data.state[key];
        setSealState((prev) => ({ ...prev, [key]: confirmed }));
        scheduleQuietRefresh();
      } catch {
        if (reqSeqRef.current[key] !== seq) return;
        setSealState((prev) => ({ ...prev, [key]: prevValue }));
        setErrorMsg("网络异常，请重试。");
      }
    },
    [scheduleQuietRefresh, triggerNodeEffect],
  );

  const toggleAllCascade = useCallback(async () => {
    const prevSnapshot = { ...sealStateRef.current };
    const anyOpen = SITE_MODULES.some((m) => !prevSnapshot[m.key]);
    const targetSealed = anyOpen;

    cascadeTimersRef.current.forEach((t) => clearTimeout(t));
    cascadeTimersRef.current = [];

    const seq = allSeqRef.current + 1;
    allSeqRef.current = seq;
    for (const m of SITE_MODULES) {
      reqSeqRef.current[m.key] = (reqSeqRef.current[m.key] ?? 0) + 1;
    }

    setErrorMsg(null);

    const wrap = wrapRef.current;
    if (wrap) {
      const rect = wrap.getBoundingClientRect();
      spawnEffect(
        rect.width / 2,
        rect.height / 2,
        targetSealed,
        rect.width < 560,
      );
    }

    SITE_MODULES.forEach((mod, idx) => {
      const timer = setTimeout(() => {
        if (sealStateRef.current[mod.key] !== targetSealed) {
          setSealState((prev) => {
            const next = { ...prev, [mod.key]: targetSealed };
            sealStateRef.current = next;
            return next;
          });
          triggerNodeEffect(idx, targetSealed);
        }
      }, idx * 60);
      cascadeTimersRef.current.push(timer);
    });

    try {
      const res = await fetch("/api/seal/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allSealed: targetSealed }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        state?: SealStateMap;
        error?: string;
      } | null;

      if (allSeqRef.current !== seq) return;

      if (!res.ok || !data?.ok || !data.state) {
        cascadeTimersRef.current.forEach((t) => clearTimeout(t));
        setSealState(prevSnapshot);
        if (res.status === 403) {
          setUnlocked(false);
          return;
        }
        setErrorMsg(data?.error || "操作失败，请重试。");
        return;
      }
      scheduleQuietRefresh();
    } catch {
      if (allSeqRef.current !== seq) return;
      cascadeTimersRef.current.forEach((t) => clearTimeout(t));
      setSealState(prevSnapshot);
      setErrorMsg("网络异常，请重试。");
    }
  }, [scheduleQuietRefresh, spawnEffect, triggerNodeEffect]);

  useEffect(() => {
    if (!unlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key >= "1" && e.key <= "5") {
        e.preventDefault();
        void toggleModule(Number(e.key) - 1);
      } else if (e.key === "0") {
        e.preventDefault();
        void toggleAllCascade();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleAllCascade, toggleModule, unlocked]);

  useEffect(() => {
    if (!unlocked) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = wrap.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let rafId = 0;
    let phase = 0;

    const tick = () => {
      phase += 0.0035;
      const rect = wrap.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const { cx, cy, rOuter, rInner, hubRadius, sealedRadius } = getRadii(
        w,
        h,
      );

      const isNight = themeRef.current === "night";
      const inkRgb = isNight ? "234, 230, 223" : "28, 27, 25";
      const sealRgb = isNight ? "204, 78, 64" : "168, 56, 43";

      ctx.clearRect(0, 0, w, h);

      // 1. 外显主细圆轨（干净发丝单环）
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${inkRgb}, 0.11)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 2. 内敛微虚环（极慢速安静旋转）
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-phase);
      ctx.beginPath();
      ctx.setLineDash([2.5, 7]);
      ctx.arc(0, 0, rInner, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${sealRgb}, 0.22)`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // 3. 节点物理运动与向心细丝
      const currentMap = sealStateRef.current;
      physicsRef.current.forEach((node) => {
        const targetP = currentMap[node.key] ? 1 : 0;
        const force = (targetP - node.p) * 0.12;
        node.vel = (node.vel + force) * 0.75;
        node.p += node.vel;
        if (Math.abs(targetP - node.p) < 0.001 && Math.abs(node.vel) < 0.001) {
          node.p = targetP;
          node.vel = 0;
        }

        const curR = rOuter + (rInner - rOuter) * node.p;
        const x = cx + Math.cos(node.angle) * curR;
        const y = cy + Math.sin(node.angle) * curR;

        const btn = nodeBtnRefs.current[node.index];
        if (btn) {
          btn.style.left = `${x}px`;
          btn.style.top = `${y}px`;
        }

        if (node.p > 0.05) {
          const rStart = hubRadius + 2;
          const rEnd = Math.max(rStart, curR - sealedRadius - 2);
          if (rEnd > rStart) {
            ctx.beginPath();
            ctx.moveTo(
              cx + Math.cos(node.angle) * rStart,
              cy + Math.sin(node.angle) * rStart,
            );
            ctx.lineTo(
              cx + Math.cos(node.angle) * rEnd,
              cy + Math.sin(node.angle) * rEnd,
            );
            ctx.strokeStyle = `rgba(${sealRgb}, ${0.28 * node.p})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      });

      // 4. 点击时的单圈极简水波
      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += (rp.maxR - rp.r) * 0.14;
        rp.alpha *= 0.9;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = rp.isSeal
          ? `rgba(${sealRgb}, ${rp.alpha})`
          : `rgba(${inkRgb}, ${rp.alpha * 0.6})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        if (rp.alpha < 0.02) ripples.splice(i, 1);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [unlocked]);

  if (!unlocked) {
    return (
      <SealGateScreen
        ariaLabel="点击输入口令以启封"
        footerLabel="缄封"
        onUnlocked={(nextState) => {
          sealStateRef.current = nextState;
          physicsRef.current.forEach((n) => {
            n.p = nextState[n.key] ? 1 : 0;
            n.vel = 0;
          });
          setSealState(nextState);
          setUnlocked(true);
        }}
      />
    );
  }

  const openCount = SITE_MODULES.filter((m) => !sealState[m.key]).length;

  return (
    <SubpageShell contentWidth="wide" footerLabel="缄封">
      <div className="orbital-stage fade-in d1 flex flex-col items-center justify-center">
        {errorMsg && (
          <p className="text-safe-zone mb-3 text-center font-serif-cn text-xs text-[#a8382b]">
            {errorMsg}
          </p>
        )}

        <div
          ref={wrapRef}
          className="relative -mx-4 h-[370px] w-[calc(100%+2rem)] max-w-[700px] select-none sm:mx-auto sm:h-[500px] sm:w-full"
        >
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          <button
            type="button"
            onClick={() => void toggleAllCascade()}
            title="点击（或按数字键 0）全部封印 / 全部解封"
            aria-label={openCount === 0 ? "全部解封" : "全部封印"}
            className="orbital-hub-btn text-safe-zone z-20 flex h-[56px] w-[56px] cursor-pointer flex-col items-center justify-center rounded-full border bg-(--bg-paper) sm:h-[74px] sm:w-[74px]"
            style={{
              borderColor:
                openCount === 0 ? "var(--orbital-seal)" : "var(--line-subtle)",
              boxShadow:
                openCount === 0 ? "0 0 24px var(--orbital-glow)" : "none",
            }}
          >
            <span className="font-serif-cn text-[17px] leading-none text-(--orbital-seal) sm:text-[22px]">
              {openCount === 0 ? "启" : "封"}
            </span>
            <span className="mt-0.5 font-serif-cn text-[11px] tracking-[0.1em] text-(--fg-muted) sm:mt-1 sm:text-xs">
              {openCount === 0 ? "皆封" : `${openCount} 显`}
            </span>
          </button>

          <div className="pointer-events-none absolute inset-0 z-20">
            {SITE_MODULES.map((mod, idx) => {
              const isSealed = sealState[mod.key];
              const no = String(idx + 1).padStart(2, "0");
              return (
                <button
                  key={mod.key}
                  ref={(el) => {
                    nodeBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  data-sealed={isSealed ? "true" : "false"}
                  aria-pressed={!isSealed}
                  aria-label={`${no} ${mod.title}：当前${isSealed ? "已封印，点击解封" : "已解封，点击封印"}`}
                  onClick={() => void toggleModule(idx)}
                  className="orbital-node pointer-events-auto cursor-pointer"
                >
                  <div className="orbital-node-disc text-safe-zone relative flex flex-col items-center justify-center rounded-full">
                    <span
                      className={`font-serif-cn leading-none transition-all duration-300 ${
                        isSealed
                          ? "text-[10px] tracking-normal text-(--orbital-seal) opacity-85 sm:text-[11px]"
                          : "pl-[0.18em] text-[11px] tracking-[0.18em] text-(--orbital-seal) sm:text-xs"
                      }`}
                    >
                      {isSealed ? "封" : no}
                    </span>
                    <span
                      className={`mt-1 pl-[0.08em] font-serif-cn leading-none tracking-[0.08em] text-(--fg-ink) transition-all duration-300 ${
                        isSealed
                          ? "text-[11px] opacity-46 sm:text-[13px]"
                          : "text-[13px] opacity-100 sm:text-[15px]"
                      }`}
                    >
                      {mod.title}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </SubpageShell>
  );
}
