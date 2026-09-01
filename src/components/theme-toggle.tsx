"use client";

import { useEffect, useState } from "react";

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
  return (
    <button className="theme-toggle" type="button" onClick={toggle} aria-label={dark ? "切换到明亮模式" : "切换到夜间模式"} title={dark ? "切换到明亮模式" : "切换到夜间模式"}>
      <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
      <span>{dark ? "明亮" : "夜间"}</span>
    </button>
  );
}
