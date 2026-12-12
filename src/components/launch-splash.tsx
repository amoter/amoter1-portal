"use client";

import { useEffect } from "react";

const SPLASH_SESSION_KEY = "amoter_splash_done";
const SPLASH_TOTAL_MS = 1850;

/**
 * 网页端「方胜交映」启动遮罩层：
 * - 由 layout.tsx <head> 内联脚本在首帧绘制前同步判定（仅浏览器新会话首次访问启用；
 *   安卓端已有原生 SplashOverlayView、或系统开启减弱动态效果时自动跳过，绝不重复播放）。
 * - 纯内联矢量 + CSS GPU 合成动画，HTML 到达第 0 毫秒即开始流畅绘制，无需等待 JS 水合。
 */
export function LaunchSplash() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.splash !== "active") {
      return;
    }

    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // ignore
    }

    const timer = window.setTimeout(() => {
      delete root.dataset.splash;
    }, SPLASH_TOTAL_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="launch-splash-overlay fixed inset-0 z-100 items-center justify-center bg-(--bg-paper)"
    >
      <svg
        viewBox="0 0 120 120"
        className="launch-splash-emblem h-[86px] w-[86px] overflow-visible"
      >
        <path
          pathLength={100}
          d="M 54.6 77.9 L 48.5 84.0 L 24.5 60.0 L 48.5 36.0 L 72.5 60.0 L 65.4 67.1"
          fill="none"
          stroke="var(--fg-ink)"
          strokeWidth="5.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="launch-fangsheng-left"
        />
        <path
          pathLength={100}
          d="M 65.4 42.1 L 71.5 36.0 L 95.5 60.0 L 71.5 84.0 L 47.5 60.0 L 54.6 52.9"
          fill="none"
          stroke="var(--fg-ink)"
          strokeWidth="5.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="launch-fangsheng-right"
        />
        <polygon
          points="60,54.0 66.0,60 60,66.0 54.0,60"
          fill="none"
          stroke="var(--splash-vermilion)"
          strokeWidth="1.5"
          className="launch-fangsheng-halo"
        />
        <polygon
          points="60,54.0 66.0,60 60,66.0 54.0,60"
          fill="var(--splash-vermilion)"
          className="launch-fangsheng-seal"
        />
      </svg>
    </div>
  );
}
