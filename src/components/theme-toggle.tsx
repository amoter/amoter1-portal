"use client";

import { IconButton, MoonIcon, SunIcon } from "@/components/common/icons";
import { useTheme } from "@/hooks/use-theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { toggleTheme } = useTheme();
  return (
    <IconButton
      className={`theme-toggle ${className}`.trim()}
      label="切换明暗模式"
      onClick={toggleTheme}
    >
      <span className="theme-icon theme-icon-light">
        <MoonIcon />
      </span>
      <span className="theme-icon theme-icon-dark">
        <SunIcon />
      </span>
    </IconButton>
  );
}
