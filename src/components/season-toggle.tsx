"use client";

import { useSite } from "@/components/site-providers";

export function SeasonToggle() {
  const { theme, toggleTheme } = useSite();
  const isNight = theme === "night";

  return (
    <div className="text-safe-zone flex items-center gap-2.5 font-serif-cn text-xs tracking-[0.25em] text-(--fg-muted)">
      <span>孟冬</span>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isNight ? "切换为日间素雪模式" : "切换为夜间夜雪模式"}
        className="pointer-events-auto group relative -m-1.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center p-1.5"
      >
        <span
          className={`absolute h-3.5 w-3.5 rounded-full border border-[#a8382b]/55 transition-all duration-300 ${
            isNight
              ? "scale-100 opacity-100 group-hover:scale-115"
              : "scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100"
          }`}
        />
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#a8382b]/85 transition-transform duration-300 group-hover:scale-110" />
      </button>
      <span>{isNight ? "夜雪" : "素雪"}</span>
    </div>
  );
}
