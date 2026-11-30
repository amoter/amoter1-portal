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
  const minSide = Math.min(w, h);
  const rOuter = Math.max(122, Math.min(218, minSide * 0.4));
  const rInner = Math.max(90, rOuter * 0.62);
  const rPointer = w < 640 ? 49 : 54;
  return { cx: w / 2, cy: h / 2, rOuter, rInner, rPointer };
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

  const spawnEffect = useCallback((x: number, y: number, toSealed: boolean) => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    ripplesRef.current.push({
      x,
      y,
      r: 18,
      maxR: toSealed ? 96 : 132,
      alpha: 0.65,
      isSeal: toSealed,
    });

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
  }, []);

  const triggerNodeEffect = useCallback(
    (index: number, toSealed: boolean) => {
      const wrap = wrapRef.current;
      const node = physicsRef.current[index];
      if (!wrap || !node) return;
      targetNeedleRef.current = node.angle;
      const rect = wrap.getBoundingClientRect();
      const { cx, cy, rOuter, rInner } = getRadii(rect.width, rect.height);
      const curR = rOuter + (rInner - rOuter) * node.p;
      spawnEffect(
        cx + Math.cos(node.angle) * curR,
        cy + Math.sin(node.angle) * curR,
        toSealed,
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
      spawnEffect(rect.width / 2, rect.height / 2, targetSealed);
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
      }, idx * 65);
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

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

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
      if (!reducedMotion) clock += 0.012;
      const rect = wrap.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const { cx, cy, rOuter, rInner, rPointer } = getRadii(w, h);

      const isNight = themeRef.current === "night";
      const inkRgb = isNight ? "232, 228, 220" : "38, 35, 31";
      const sealRgb = isNight ? "204, 78, 64" : "168, 56, 43";
      const sealHex = isNight ? "#cc4e40" : "#a8382b";

      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.translate(cx, cy);

      ctx.beginPath();
      ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${inkRgb}, 0.11)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.rotate(clock * 0.08);
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI * 2) / 60;
        const major = i % 12 === 0;
        const len = major ? 8 : 4;
        const r1 = rOuter + 13;
        const r2 = r1 + len;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.strokeStyle = `rgba(${inkRgb}, ${major ? 0.24 : 0.09})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.rotate(-clock * 0.12);
      ctx.beginPath();
      ctx.setLineDash([3, 6]);
      ctx.arc(0, 0, rInner, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${sealRgb}, 0.34)`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      const delta = shortestDelta(needleRef.current, targetNeedleRef.current);
      needleRef.current += reducedMotion ? delta : delta * 0.12;
      ctx.beginPath();
      ctx.arc(0, 0, rPointer, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${inkRgb}, 0.12)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      const nx = Math.cos(needleRef.current) * rPointer;
      const ny = Math.sin(needleRef.current) * rPointer;
      ctx.beginPath();
      ctx.arc(nx, ny, 3, 0, Math.PI * 2);
      ctx.fillStyle = sealHex;
      ctx.fill();

      ctx.restore();

      const currentMap = sealStateRef.current;
      physicsRef.current.forEach((node) => {
        const targetP = currentMap[node.key] ? 1 : 0;
        if (reducedMotion) {
          node.p = targetP;
          node.vel = 0;
        } else {
          const force = (targetP - node.p) * 0.11;
          node.vel = (node.vel + force) * 0.76;
          node.p += node.vel;
          if (Math.abs(targetP - node.p) < 0.001 && Math.abs(node.vel) < 0.001) {
            node.p = targetP;
            node.vel = 0;
          }
        }

        const curR = rOuter + (rInner - rOuter) * node.p;
        const x = cx + Math.cos(node.angle) * curR;
        const y = cy + Math.sin(node.angle) * curR;

        const btn = nodeBtnRefs.current[node.index];
        if (btn) {
          btn.style.left = `${x}px`;
          btn.style.top = `${y}px`;
        }

        if (node.p > 0.25) {
          const ox = cx + Math.cos(node.angle) * rOuter;
          const oy = cy + Math.sin(node.angle) * rOuter;
          ctx.beginPath();
          ctx.arc(ox, oy, 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${inkRgb}, ${0.24 * node.p})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        const openRatio = Math.max(0, 1 - node.p);
        if (openRatio > 0.02) {
          const span = 0.28 * openRatio;
          ctx.beginPath();
          ctx.arc(cx, cy, rOuter, node.angle - span, node.angle + span);
          ctx.strokeStyle = `rgba(${inkRgb}, ${0.38 * openRatio})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.moveTo(
          cx + Math.cos(node.angle) * rPointer,
          cy + Math.sin(node.angle) * rPointer,
        );
        ctx.lineTo(
          cx + Math.cos(node.angle) * rOuter,
          cy + Math.sin(node.angle) * rOuter,
        );
        ctx.strokeStyle = `rgba(${inkRgb}, ${hoveredIndexRef.current === node.index ? 0.26 : 0.09})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        if (node.p > 0.02) {
          ctx.beginPath();
          ctx.moveTo(
            cx + Math.cos(node.angle) * 43,
            cy + Math.sin(node.angle) * 43,
          );
          ctx.lineTo(x, y);
          ctx.strokeStyle = `rgba(${sealRgb}, ${0.62 * node.p})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      });

      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += (rp.maxR - rp.r) * 0.11;
        rp.alpha *= 0.92;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = rp.isSeal
          ? `rgba(${sealRgb}, ${rp.alpha})`
          : `rgba(${inkRgb}, ${rp.alpha * 0.7})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        if (rp.alpha < 0.015) ripples.splice(i, 1);
      }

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
          className="relative mx-auto h-[430px] w-full max-w-[740px] select-none sm:h-[520px]"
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
            className="orbital-hub-btn text-safe-zone z-20 flex h-[78px] w-[78px] cursor-pointer flex-col items-center justify-center rounded-full border border-(--orbital-seal) bg-(--bg-paper) sm:h-[86px] sm:w-[86px]"
            style={{ boxShadow: "0 0 28px var(--orbital-glow)" }}
          >
            <span className="font-serif-cn text-[24px] leading-none text-(--orbital-seal)">
              {openCount === 0 ? "启" : "封"}
            </span>
            <span className="mt-1 font-serif-cn text-xs tracking-[0.14em] text-(--fg-muted)">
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
                  style={{ left: "50%", top: "50%" }}
                >
                  <div
                    className="orbital-node-disc text-safe-zone relative flex h-[78px] w-[78px] flex-col items-center justify-center rounded-full border sm:h-[86px] sm:w-[86px]"
                    style={
                      isSealed
                        ? {
                            background: "var(--orbital-node-sealed)",
                            borderColor: "var(--orbital-seal)",
                            boxShadow: "none",
                          }
                        : {
                            background: "var(--orbital-node-open)",
                            borderColor: "var(--fg-ink)",
                            boxShadow: "0 8px 24px -12px rgba(0,0,0,0.22)",
                          }
                    }
                  >
                    <span
                      className="pl-[0.2em] font-serif-cn text-xs tracking-[0.2em] transition-colors duration-300"
                      style={{
                        color: isSealed
                          ? "var(--fg-muted)"
                          : "var(--orbital-seal)",
                      }}
                    >
                      {no}
                    </span>
                    <span
                      className="mt-1 pl-[0.12em] font-serif-cn text-[15px] tracking-[0.12em] text-(--fg-ink) transition-opacity duration-300 sm:text-[16px]"
                      style={{ opacity: isSealed ? 0.55 : 1 }}
                    >
                      {mod.title}
                    </span>
                    <span
                      className="orbital-corner-seal font-serif-cn"
                      aria-hidden="true"
                    >
                      封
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
