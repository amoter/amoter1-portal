"use client";

import { useEffect, useState } from "react";
import { IconButton, MoonIcon, SunIcon } from "./icons";

type Theme = "light" | "dark";
const STORAGE_KEY = "amoter1-theme";

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const initial = saved === "dark" || saved === "light" ? saved : systemTheme();
    document.documentElement.dataset.theme = initial;
    queueMicrotask(() => setTheme(initial));

    if (!saved) {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = () => {
        const next = systemTheme();
        document.documentElement.dataset.theme = next;
        setTheme(next);
      };
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    }
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.dataset.theme = next;
    setTheme(next);
  }

  const dark = theme === "dark";
  return <IconButton className="theme-toggle" label={dark ? "切换到明亮模式" : "切换到夜间模式"} onClick={toggle}>{dark ? <SunIcon /> : <MoonIcon />}</IconButton>;
}
