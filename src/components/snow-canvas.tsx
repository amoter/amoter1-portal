"use client";

import { useEffect, useRef } from "react";

type Print = { x: number; y: number; a: number; born: number; scale?: number };
type Bird = {
  x: number;
  y: number;
  a: number;
  stepsLeft: number;
  totalSteps: number;
  nextStepAt: number;
  stepInterval: number;
  side: number;
};

function inSafeZone(x: number, y: number, pad = 8) {
  const zones = document.querySelectorAll(".text-safe-zone, #text-safe-zone");
  if (!zones || zones.length === 0) return false;

  for (let i = 0; i < zones.length; i++) {
    const el = zones[i];
    const er = el.getBoundingClientRect();
    if (er.width > 0 && er.height > 0) {
      if (
        x >= er.left - pad &&
        x <= er.right + pad &&
        y >= er.top - pad &&
        y <= er.bottom + pad
      ) {
        return true;
      }
    }
  }
  return false;
}

function strokeClawPaths(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(0, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(9, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(7, -5);
  ctx.moveTo(0, 0);
  ctx.lineTo(7, 5);
  ctx.stroke();
}

export function SnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0;
    let H = 0;
    let prints: Print[] = [];
    let clickBirds: Bird[] = [];
    let lx: number | null = null;
    let ly: number | null = null;
    let acc = 0;
    let side = 1;
    let lastPointerAt = 0;
    let idleBird: Bird | null = null;
    let nextIdleBirdAt = performance.now() + 1800;
    let rafId = 0;

    function addPrint(px: number, py: number, a: number, now: number, scale = 1) {
      if (inSafeZone(px, py, 24)) return false;
      prints.push({ x: px, y: py, a, born: now, scale });
      if (prints.length > 110) prints.shift();
      return true;
    }

    function spawnIdleBird(now: number) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const x = W * (0.18 + Math.random() * 0.64);
        const y = H * (0.16 + Math.random() * 0.68);
        if (!inSafeZone(x, y, 60)) {
          const total = 5 + Math.floor(Math.random() * 4);
          idleBird = {
            x,
            y,
            a: Math.random() * Math.PI * 2,
            stepsLeft: total,
            totalSteps: total,
            nextStepAt: now,
            stepInterval: 260,
            side: 1,
          };
          return;
        }
      }
    }

    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function onPointerMove(e: PointerEvent) {
      const x = e.clientX;
      const y = e.clientY;
      const now = performance.now();
      lastPointerAt = now;
      if (lx === null || ly === null) {
        lx = x;
        ly = y;
        return;
      }
      const dx = x - lx;
      const dy = y - ly;
      const d = Math.hypot(dx, dy);
      acc += d;
      if (acc > 34 && d > 0) {
        const a = Math.atan2(dy, dx);
        side *= -1;
        const px = x + Math.cos(a + Math.PI / 2) * 7 * side;
        const py = y + Math.sin(a + Math.PI / 2) * 7 * side;
        addPrint(px, py, a, now);
        acc = 0;
      }
      lx = x;
      ly = y;
    }

    function onPointerLeave() {
      lx = null;
      ly = null;
    }

    function onPointerDown(e: PointerEvent) {
      const x = e.clientX;
      const y = e.clientY;
      const now = performance.now();
      lastPointerAt = now;
      if (inSafeZone(x, y, 20)) return;

      // 惊鸿踏雪：从点击位置朝随机方向“哒、哒、哒”踩出 5~7 步小鸟脚印后飞走
      const a = Math.random() * Math.PI * 2;
      const initialSide = Math.random() < 0.5 ? 1 : -1;
      const firstPx = x + Math.cos(a + Math.PI / 2) * 6 * initialSide;
      const firstPy = y + Math.sin(a + Math.PI / 2) * 6 * initialSide;
      addPrint(firstPx, firstPy, a, now, 1);

      if (!reduced) {
        const total = 4 + Math.floor(Math.random() * 3);
        clickBirds.push({
          x,
          y,
          a,
          stepsLeft: total,
          totalSteps: total,
          nextStepAt: now + 135,
          stepInterval: 145,
          side: initialSide,
        });
      }
    }

    function advanceBird(b: Bird, now: number): boolean {
      if (now < b.nextStepAt) return true;
      b.a += (Math.random() - 0.5) * 0.32;
      b.x += Math.cos(b.a) * 30;
      b.y += Math.sin(b.a) * 30;
      b.side *= -1;
      const px = b.x + Math.cos(b.a + Math.PI / 2) * 7 * b.side;
      const py = b.y + Math.sin(b.a + Math.PI / 2) * 7 * b.side;

      const outOfBounds = px < 20 || px > W - 20 || py < 20 || py > H - 20;
      // 最后一步稍微轻浅一点，像蹬地飞起
      const scale = b.stepsLeft === 1 ? 0.78 : 1;
      if (outOfBounds || !addPrint(px, py, b.a, now, scale)) {
        return false;
      }

      b.stepsLeft -= 1;
      if (b.stepsLeft <= 0) return false;
      b.nextStepAt = now + b.stepInterval + Math.random() * 55;
      return true;
    }

    function stepBirds(now: number) {
      if (reduced) return;

      // 点击触发的惊鸿步伐
      clickBirds = clickBirds.filter((b) => advanceBird(b, now));

      // 闲置时的随机漫步小鸟
      if (now - lastPointerAt < 2200 || clickBirds.length > 0) {
        idleBird = null;
        nextIdleBirdAt = now + 2600;
        return;
      }
      if (!idleBird) {
        if (now >= nextIdleBirdAt) spawnIdleBird(now);
        return;
      }
      if (!advanceBird(idleBird, now)) {
        idleBird = null;
        nextIdleBirdAt = now + 3200 + Math.random() * 2600;
      }
    }

    function frame() {
      if (!ctx) return;

      // 纯净留白宣纸底色（无杂点）
      ctx.fillStyle = "#f5f3ef";
      ctx.fillRect(0, 0, W, H);

      const now = performance.now();
      stepBirds(now);

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // 极简水墨褐爪印
      prints = prints.filter((p) => now - p.born < 3200);
      for (const p of prints) {
        const life = 1 - (now - p.born) / 3200;
        const s = p.scale ?? 1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        if (s !== 1) ctx.scale(s, s);
        ctx.strokeStyle = `rgba(110,98,86,${0.36 * life * s})`;
        ctx.lineWidth = 1.5;
        strokeClawPaths(ctx);
        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointerdown", onPointerDown);
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 h-full w-full pointer-events-none"
    />
  );
}
