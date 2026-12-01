"use client";

import { useRouter } from "next/navigation";

export function SignOutButton() {
  const router = useRouter();

  async function handleSignOut() {
    await fetch("/api/auth/sign-out", { method: "POST" }).catch(() => null);
    (
      window as Window & {
        AmoterBridge?: { clearAuthCookies?: () => void };
      }
    ).AmoterBridge?.clearAuthCookies?.();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      aria-label="退出登录"
      className="pointer-events-auto group relative inline-flex cursor-pointer items-center justify-center px-3 py-1"
    >
      {/* 默认显示一枚朱红空心圆环，悬停时淡出 */}
      <span
        aria-hidden="true"
        className="h-2 w-2 rounded-full border-[1.5px] border-[#a8382b]/75 transition-all duration-300 group-hover:scale-50 group-hover:opacity-0"
      />
      {/* 悬停时浮现文字（去除右侧多余字距保证严格居中） */}
      <span className="font-serif-cn absolute pl-[0.25em] text-xs tracking-[0.25em] whitespace-nowrap text-[#a8382b] opacity-0 transition-opacity duration-300 group-hover:opacity-100">
        退出
      </span>
    </button>
  );
}
