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

interface SparkEffect {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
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
      rPointer: 36,
      hubRadius: 29,
      openRadius: 32,
      sealedRadius: 25,
      isCompact,
    };
  }
  const rOuter = Math.max(176, Math.min(208, minSide * 0.385));
  const rInner = Math.round(rOuter * 0.68);
  return {
    cx: w / 2,
    cy: h / 2,
    rOuter,
    rInner,
    rPointer: 50,
    hubRadius: 37,
    openRadius: 41,
    sealedRadius: 32,
    isCompact,
  };
}

function shortestDelta(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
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
  const hoveredIndexRef = useRef(-1);
  const targetNeedleRef = useRef(-Math.PI / 2);
  const needleRef = useRef(-Math.PI / 2);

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
  const sparksRef = useRef<SparkEffect[]>([]);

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
      ripplesRef.current.push(
        compact
          ? {
              x,
              y,
              r: 18,
              maxR: 54,
              alpha: 0.45,
              isSeal: toSealed,
            }
          : {
              x,
              y,
              r: 22,
              maxR: toSealed ? 96 : 128,
              alpha: 0.62,
              isSeal: toSealed,
            },
      );

      if (!compact) {
        const count = 12;
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
          const speed = (toSealed ? -1 : 1) * (1.1 + Math.random() * 1.8);
          sparksRef.current.push({
            x: x + Math.cos(a) * (toSealed ? 36 : 16),
            y: y + Math.sin(a) * (toSealed ? 36 : 16),
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            life: 1,
            isSeal: toSealed,
          });
        }
      }
    },
    [],
  );

  const triggerNodeEffect = useCallback(
    (index: number, toSealed: boolean) => {
      const wrap = wrapRef.current;
      const node = physicsRef.current[index];
      if (!wrap || !node) return;
      targetNeedleRef.current = node.angle;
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
    let clock = 0;

    const tick = () => {
      clock += 0.012;
      const rect = wrap.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const {
        cx,
        cy,
        rOuter,
        rInner,
        rPointer,
        hubRadius,
        openRadius,
        sealedRadius,
        isCompact,
      } = getRadii(w, h);

      const isNight = themeRef.current === "night";
      const inkRgb = isNight ? "234, 230, 223" : "28, 27, 25";
      const sealRgb = isNight ? "204, 78, 64" : "168, 56, 43";
      const sealHex = isNight ? "#cc4e40" : "#a8382b";

      ctx.clearRect(0, 0, w, h);

      // 1. 外显主细圆轨
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${inkRgb}, 0.11)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      if (!isCompact) {
        // 电脑端：外圈 60 道旋转星盘刻度 + 清晰旋转内环 + 鼠标追随指针珠
        ctx.save();
        ctx.translate(cx, cy);

        ctx.save();
        ctx.rotate(clock * 0.08);
        for (let i = 0; i < 60; i++) {
          const a = (i * Math.PI * 2) / 60;
          const major = i % 12 === 0;
          const len = major ? 9 : 4;
          const r1 = rOuter + 14;
          const r2 = r1 + len;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          ctx.strokeStyle = `rgba(${inkRgb}, ${major ? 0.25 : 0.1})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.rotate(-clock * 0.12);
        ctx.beginPath();
        ctx.setLineDash([3, 6]);
        ctx.arc(0, 0, rInner, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${sealRgb}, 0.35)`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();

        const delta = shortestDelta(needleRef.current, targetNeedleRef.current);
        needleRef.current += delta * 0.12;
        ctx.beginPath();
        ctx.arc(0, 0, rPointer, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${inkRgb}, 0.13)`;
        ctx.lineWidth = 1;
        ctx.stroke();

        const nx = Math.cos(needleRef.current) * rPointer;
        const ny = Math.sin(needleRef.current) * rPointer;
        ctx.beginPath();
        ctx.arc(nx, ny, 3, 0, Math.PI * 2);
        ctx.fillStyle = sealHex;
        ctx.fill();

        ctx.restore();
      } else {
        // 手机端：仅保留一圈极轻柔慢转内虚环
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-clock * 0.3);
        ctx.beginPath();
        ctx.setLineDash([2.5, 7]);
        ctx.arc(0, 0, rInner, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${sealRgb}, 0.22)`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // 2. 节点物理运动与连接细丝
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

        const curDiscR = openRadius + (sealedRadius - openRadius) * node.p;

        if (!isCompact) {
          if (node.p > 0.25) {
            const ox = cx + Math.cos(node.angle) * rOuter;
            const oy = cy + Math.sin(node.angle) * rOuter;
            ctx.beginPath();
            ctx.arc(ox, oy, 4, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${inkRgb}, ${0.22 * node.p})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          const openRatio = Math.max(0, 1 - node.p);
          if (openRatio > 0.02) {
            const span = 0.26 * openRatio;
            ctx.beginPath();
            ctx.arc(cx, cy, rOuter, node.angle - span, node.angle + span);
            ctx.strokeStyle = `rgba(${inkRgb}, ${0.36 * openRatio})`;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }

          // 径向细线分两段裁剪在圆盘外缘，绝不穿透半透明素敛圆盘内部
          const cosA = Math.cos(node.angle);
          const sinA = Math.sin(node.angle);
          const spokeColor = `rgba(${inkRgb}, ${hoveredIndexRef.current === node.index ? 0.28 : 0.09})`;

          const innerEnd = Math.max(rPointer, curR - curDiscR - 3);
          if (innerEnd > rPointer) {
            ctx.beginPath();
            ctx.moveTo(cx + cosA * rPointer, cy + sinA * rPointer);
            ctx.lineTo(cx + cosA * innerEnd, cy + sinA * innerEnd);
            ctx.strokeStyle = spokeColor;
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          const outerStart = curR + curDiscR + 3;
          const outerEnd = rOuter - 5;
          if (outerStart < outerEnd) {
            ctx.beginPath();
            ctx.moveTo(cx + cosA * outerStart, cy + sinA * outerStart);
            ctx.lineTo(cx + cosA * outerEnd, cy + sinA * outerEnd);
            ctx.strokeStyle = spokeColor;
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          if (node.p > 0.03) {
            const tStart = hubRadius + 2;
            const tEnd = Math.max(tStart, curR - curDiscR - 2);
            if (tEnd > tStart) {
              ctx.beginPath();
              ctx.moveTo(cx + cosA * tStart, cy + sinA * tStart);
              ctx.lineTo(cx + cosA * tEnd, cy + sinA * tEnd);
              ctx.strokeStyle = `rgba(${sealRgb}, ${0.58 * node.p})`;
              ctx.lineWidth = 1.3;
              ctx.stroke();
            }
          }
        } else if (node.p > 0.05) {
          const rStart = hubRadius + 2;
          const rEnd = Math.max(rStart, curR - curDiscR - 2);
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

      // 3. 点击水波
      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += (rp.maxR - rp.r) * (isCompact ? 0.14 : 0.11);
        rp.alpha *= isCompact ? 0.9 : 0.92;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = rp.isSeal
          ? `rgba(${sealRgb}, ${rp.alpha})`
          : `rgba(${inkRgb}, ${rp.alpha * 0.65})`;
        ctx.lineWidth = isCompact ? 1 : 1.2;
        ctx.stroke();
        if (rp.alpha < 0.02) ripples.splice(i, 1);
      }

      // 4. 电脑端星尘粒子
      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.95;
        sp.vy *= 0.95;
        sp.life *= 0.92;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 1.6, 0, Math.PI * 2);
        ctx.fillStyle = sp.isSeal
          ? `rgba(${sealRgb}, ${sp.life})`
          : `rgba(${inkRgb}, ${sp.life * 0.75})`;
        ctx.fill();
        if (sp.life < 0.03) sparks.splice(i, 1);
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
          className="relative -mx-4 h-[370px] w-[calc(100%+2rem)] max-w-[720px] select-none sm:mx-auto sm:h-[520px] sm:w-full"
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
                  onMouseEnter={() => {
                    hoveredIndexRef.current = idx;
                    targetNeedleRef.current = physicsRef.current[idx].angle;
                  }}
                  onMouseLeave={() => {
                    if (hoveredIndexRef.current === idx) {
                      hoveredIndexRef.current = -1;
                    }
                  }}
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
