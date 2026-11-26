"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { SeasonToggle } from "@/components/season-toggle";
import { SnowCanvas } from "@/components/snow-canvas";

export function SubpageShell({
  actions,
  contentWidth = "narrow",
  footerLabel,
  children,
}: {
  actions?: ReactNode;
  contentWidth?: "narrow" | "wide";
  footerLabel: string;
  children: ReactNode;
}) {
  const widthClass =
    contentWidth === "wide" ? "max-w-[820px]" : "max-w-[680px]";

  return (
    <main className="relative min-h-dvh overflow-x-hidden">
      <SnowCanvas />

      <div className="pointer-events-none relative z-10 mx-auto flex min-h-dvh w-full max-w-[1160px] flex-col justify-between px-7 py-8 sm:px-14 sm:py-12">
        {/* 顶栏：左返回主页 + 右昼夜时令切换（与主页 / 封印页严格对齐） */}
        <header className="fade-in flex items-center justify-between border-b border-(--line-subtle) pb-4">
          <Link
            href="/"
            className="text-safe-zone pointer-events-auto font-serif-cn text-xs tracking-[0.22em] text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
          >
            返回主页
          </Link>
          <SeasonToggle />
        </header>

        {/* 中部内容区 */}
        <div
          className={`pointer-events-auto mx-auto my-10 w-full flex-1 sm:my-14 ${widthClass}`}
        >
          {actions && (
            <div className="text-safe-zone fade-in d1 mb-5 flex flex-wrap items-center justify-end gap-4 text-xs">
              {actions}
            </div>
          )}

          {children}
        </div>

        {/* 底栏：全站统一双端落款 */}
        <footer className="fade-in flex items-center justify-between border-t border-(--line-subtle) pt-4 text-xs tracking-[0.2em] text-(--fg-muted)">
          <span className="text-safe-zone font-serif-cn">雪泥鸿爪</span>
          <span className="text-safe-zone font-serif-cn">{footerLabel}</span>
        </footer>
      </div>
    </main>
  );
}
