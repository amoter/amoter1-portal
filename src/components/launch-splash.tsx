"use client";

import { useEffect } from "react";

const SPLASH_SESSION_KEY = "amoter_splash_done";
const SPLASH_TOTAL_MS = 1850;

/**
 * 网页端「三式随机」启动遮罩层（方胜交映 / 月洞远岫 / 海棠花窗）：
 * - 由 layout.tsx <head> 内联脚本在首帧绘制前同步随机选型（自动避开上一次），
 *   仅浏览器新会话首次访问启用；安卓端已有原生 SplashOverlayView 或开启减弱动态效果时自动跳过。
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
      delete root.dataset.splashVariant;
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
      {/* 1. 方胜交映 */}
      <svg
        data-variant="fangsheng"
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

      {/* 2. 月洞远岫 */}
      <svg
        data-variant="moongate"
        viewBox="0 0 120 120"
        className="launch-splash-emblem h-[86px] w-[86px] overflow-visible"
      >
        <defs>
          <clipPath id="launch-moongate-clip">
            <circle cx="60" cy="60" r="38" />
          </clipPath>
        </defs>
        <g clipPath="url(#launch-moongate-clip)">
          <circle
            cx="46"
            cy="44"
            r="9.4"
            fill="var(--splash-vermilion)"
            className="launch-moongate-sun"
          />
          <path
            d="M 10 75 C 34 60 54 61 74 71 C 86 66 98 63 112 65 L 112 108 L 10 108 Z"
            fill="var(--fg-ink)"
            className="launch-moongate-far"
          />
          <path
            d="M 8 84 C 44 76 68 63 112 71 L 112 108 L 8 108 Z"
            fill="var(--fg-ink)"
            className="launch-moongate-near"
          />
        </g>
        <circle
          cx="60"
          cy="60"
          r="38"
          pathLength={100}
          fill="none"
          stroke="var(--fg-ink)"
          strokeWidth="4.4"
          strokeLinecap="round"
          className="launch-moongate-ring"
        />
      </svg>

      {/* 3. 海棠花窗 */}
      <svg
        data-variant="begonia"
        viewBox="0 0 120 120"
        className="launch-splash-emblem h-[86px] w-[86px] overflow-visible"
      >
        <path
          pathLength={100}
          d="M 46.2 37.6 A 13.8 13.8 0 0 1 73.8 37.6 A 13.8 13.8 0 0 1 82.4 46.2 A 13.8 13.8 0 0 1 82.4 73.8 A 13.8 13.8 0 0 1 73.8 82.4 A 13.8 13.8 0 0 1 46.2 82.4 A 13.8 13.8 0 0 1 37.6 73.8 A 13.8 13.8 0 0 1 37.6 46.2 A 13.8 13.8 0 0 1 46.2 37.6 Z"
          fill="none"
          stroke="var(--fg-ink)"
          strokeWidth="5.0"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="launch-begonia-frame"
        />
        <rect
          x="51.6"
          y="51.6"
          width="16.8"
          height="16.8"
          rx="3.2"
          fill="none"
          stroke="var(--splash-vermilion)"
          strokeWidth="1.5"
          className="launch-begonia-halo"
        />
        <rect
          x="51.6"
          y="51.6"
          width="16.8"
          height="16.8"
          rx="3.2"
          fill="var(--splash-vermilion)"
          className="launch-begonia-seal"
        />
      </svg>
    </div>
  );
}
