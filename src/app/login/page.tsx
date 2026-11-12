"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { SnowCanvas } from "@/components/snow-canvas";
import { RippleMark } from "@/components/wordmark";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const nextPath =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        setError(payload?.error || "登录失败，请检查账号或密码。");
        setSubmitting(false);
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("网络请求失败，请稍后重试。");
      setSubmitting(false);
    }
  }

  async function handleReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;

      if (!res.ok) {
        setError(payload?.error || "发送失败，请稍后重试。");
        setSubmitting(false);
        return;
      }

      setNotice(
        payload?.message ||
          "若该邮箱属于受邀账号，重置链接已发送至邮箱。"
      );
      setSubmitting(false);
    } catch {
      setError("网络请求失败，请稍后重试。");
      setSubmitting(false);
    }
  }

  return (
    <div className="pointer-events-auto relative w-full max-w-[400px] border border-(--line-subtle) bg-(--bg-card) p-7 backdrop-blur-[2px] transition-colors duration-300 sm:p-9">
      {/* 四角微装饰线 */}
      <span className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-(--fg-ink)/35" />
      <span className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-(--fg-ink)/35" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-(--fg-ink)/35" />
      <span className="pointer-events-none absolute right-0 bottom-0 h-2.5 w-2.5 border-r border-b border-(--fg-ink)/35" />

      <div className="flex items-center justify-between border-b border-(--line-subtle) pb-4">
        <div>
          <h1 className="font-serif-cn text-2xl tracking-[0.18em] text-(--fg-ink)">
            {mode === "login" ? "雪泥留印" : "重置密钥"}
          </h1>
          <p className="mt-1 font-serif-cn text-xs tracking-[0.14em] text-(--fg-muted)">
            {mode === "login" ? "私密门户 · 凭信入内" : "发送密码重置邮件"}
          </p>
        </div>
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-xs border border-[#a8382b]/50 font-serif-cn text-xs text-[#a8382b]">
          私
        </span>
      </div>

      <form
        onSubmit={mode === "login" ? handleLogin : handleReset}
        className="mt-6 space-y-5"
      >
        <div>
          <label
            htmlFor="email"
            className="block font-serif-cn text-xs tracking-[0.2em] text-(--fg-muted)"
          >
            邮箱
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="mt-2 w-full border-b border-(--line-subtle) bg-transparent py-2 font-serif-cn text-sm tracking-wide text-(--fg-ink) placeholder:text-(--fg-muted)/45 focus:border-[#a8382b] focus:outline-none"
          />
        </div>

        {mode === "login" && (
          <div>
            <label
              htmlFor="password"
              className="block font-serif-cn text-xs tracking-[0.2em] text-(--fg-muted)"
            >
              密码
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-2 w-full border-b border-(--line-subtle) bg-transparent py-2 font-serif-cn text-sm tracking-wide text-(--fg-ink) placeholder:text-(--fg-muted)/45 focus:border-[#a8382b] focus:outline-none"
            />
          </div>
        )}

        {error && (
          <p className="border-l-2 border-[#a8382b] pl-3 font-serif-cn text-xs leading-relaxed text-[#a8382b]">
            {error}
          </p>
        )}

        {notice && (
          <p className="border-l-2 border-(--fg-ink)/50 pl-3 font-serif-cn text-xs leading-relaxed text-(--fg-ink)">
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 border border-(--fg-ink) bg-(--fg-ink) py-2.5 font-serif-cn text-sm tracking-[0.28em] text-[#f5f3ef] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>
            {submitting
              ? "验证中…"
              : mode === "login"
                ? "入内"
                : "发送重置邮件"}
          </span>
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between pt-2 font-serif-cn text-xs tracking-[0.14em] text-(--fg-muted)">
        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "reset" : "login");
            setError(null);
            setNotice(null);
          }}
          className="cursor-pointer transition-colors hover:text-(--fg-ink)"
        >
          {mode === "login" ? "忘记密码？" : "返回密码登录"}
        </button>
        <span className="text-[11px] opacity-60">amoter1.com</span>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="relative min-h-dvh select-none overflow-hidden">
      <SnowCanvas />

      <div className="pointer-events-none relative z-10 mx-auto flex min-h-dvh max-w-[1160px] flex-col justify-between px-7 py-8 sm:px-14 sm:py-12">
        {/* 顶栏 */}
        <header className="fade-in flex items-center justify-between border-b border-(--line-subtle) pb-4">
          <div className="text-safe-zone inline-flex items-center gap-2.5 text-(--fg-ink)">
            <RippleMark className="h-5 w-6 opacity-80" />
            <span className="font-serif-cn text-sm italic tracking-[0.18em] text-(--fg-ink)/80">
              amoter1.com
            </span>
          </div>

          <div className="text-safe-zone flex items-center gap-2.5 font-serif-cn text-xs tracking-[0.25em] text-(--fg-muted)">
            <span>孟冬</span>
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#a8382b]/80" />
            <span>素雪</span>
          </div>
        </header>

        {/* 中部登录卡片 */}
        <div className="fade-in d1 my-auto flex items-center justify-center py-10">
          <Suspense fallback={null}>
            <LoginFormContent />
          </Suspense>
        </div>

        {/* 底栏 */}
        <footer className="fade-in flex items-center justify-between border-t border-(--line-subtle) pt-4 text-xs tracking-[0.2em] text-(--fg-muted)">
          <span className="text-safe-zone font-serif-cn">雪泥鸿爪</span>
          <span className="text-safe-zone font-serif-cn">闭门谢客</span>
        </footer>
      </div>
    </main>
  );
}
