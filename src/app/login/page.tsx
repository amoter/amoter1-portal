"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSite } from "@/components/site-providers";
import { SnowCanvas } from "@/components/snow-canvas";

type LoginCenter = "char" | "vertical";

const LAST_CENTER_KEY = "amoter_login_last";

function pickNextCenter(): LoginCenter {
  try {
    const last = sessionStorage.getItem(LAST_CENTER_KEY);
    const next: LoginCenter =
      last === "char"
        ? "vertical"
        : last === "vertical"
          ? "char"
          : Math.random() < 0.5
            ? "char"
            : "vertical";
    sessionStorage.setItem(LAST_CENTER_KEY, next);
    return next;
  } catch {
    return "char";
  }
}

function LoginGateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useSite();

  const rawNext = searchParams.get("next");
  const nextPath =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/";

  const [center, setCenter] = useState<LoginCenter>("char");
  const [ready, setReady] = useState(false);
  const [isDirectMode, setIsDirectMode] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isDissolving, setIsDissolving] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const headerRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const celestialRef = useRef<HTMLButtonElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const pwdRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      const direct = window.innerWidth < 640 || "AmoterBridge" in window;
      setIsDirectMode(direct);
      if (direct) {
        setIsOpen(true);
      } else {
        setCenter(pickNextCenter());
      }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const openGate = useCallback(() => {
    if (isDissolving) return;
    if (isOpen) {
      if (emailRef.current && !emailRef.current.value) {
        emailRef.current.focus();
      } else {
        pwdRef.current?.focus();
      }
      return;
    }
    setIsOpen(true);
    setTimeout(() => {
      if (emailRef.current && !emailRef.current.value) {
        emailRef.current.focus();
      } else {
        pwdRef.current?.focus();
      }
    }, 200);
  }, [isDissolving, isOpen]);

  const closeGate = useCallback(() => {
    if (isDirectMode || window.innerWidth < 640 || "AmoterBridge" in window) {
      return;
    }
    if (!isOpen || submitting || isDissolving) return;
    setIsOpen(false);
    setError(null);
    setNotice(null);
    emailRef.current?.blur();
    pwdRef.current?.blur();
  }, [isDirectMode, isDissolving, isOpen, submitting]);

  // 点击空白纸面或按 Esc 合上；闭门态按空格/回车直接启门
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (isDirectMode || window.innerWidth < 640 || "AmoterBridge" in window) {
        return;
      }
      if (!isOpen) return;
      const target = e.target as Node | null;
      if (!target) return;
      if (headerRef.current?.contains(target)) return;
      if (formRef.current?.contains(target)) return;
      if (celestialRef.current?.contains(target)) return;
      closeGate();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        closeGate();
        return;
      }
      if (
        (e.key === "Enter" || e.key === " ") &&
        !isOpen &&
        document.activeElement === document.body
      ) {
        e.preventDefault();
        openGate();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeGate, isOpen, openGate]);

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
        message?: string;
      } | null;

      if (!res.ok) {
        setError(
          payload?.error || payload?.message || "登录失败，请检查账号或密钥。"
        );
        setShakeKey((k) => k + 1);
        setSubmitting(false);
        return;
      }

      (
        window as Window & {
          AmoterBridge?: { syncAuthCookies?: () => void };
        }
      ).AmoterBridge?.syncAuthCookies?.();

      setIsDissolving(true);
      setTimeout(() => {
        router.replace(nextPath);
        router.refresh();
      }, 420);
    } catch {
      setError("网络请求失败，请稍后重试。");
      setShakeKey((k) => k + 1);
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
        setShakeKey((k) => k + 1);
        setSubmitting(false);
        return;
      }

      setNotice(
        payload?.message || "若该邮箱属于受邀账号，重置链接已发送至邮箱。"
      );
      setSubmitting(false);
    } catch {
      setError("网络请求失败，请稍后重试。");
      setShakeKey((k) => k + 1);
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="pointer-events-none relative z-10 flex min-h-dvh w-full items-center justify-center px-7 pb-[8vh] pt-6">
        <div
          className={`login-gate relative flex min-h-[310px] w-full max-w-[312px] flex-col items-center justify-center ${
            isDirectMode ? "direct-form open" : isOpen ? "open" : ""
          } ${isDissolving ? "dissolving" : ""} ${
            ready ? "opacity-100" : "opacity-100 sm:opacity-0"
          }`}
        >
          {/* 中央轮换意象（单字「启」 / 无红点竖排「叩门」） */}
          <div ref={headerRef} className="login-gate-header">
            {center === "char" && (
              <>
                <span className="login-h-wing left" aria-hidden="true" />
                <span className="login-h-wing right" aria-hidden="true" />
              </>
            )}

            <button
              type="button"
              onClick={openGate}
              aria-label="点击启门登录"
              className="login-center-trigger pointer-events-auto"
            >
              {center === "char" ? (
                <span className="font-serif-cn text-[44px] leading-none font-medium text-[#a8382b]">
                  启
                </span>
              ) : (
                <span className="font-serif-cn text-[24px] leading-none tracking-[0.36em] text-(--fg-ink)/88 [writing-mode:vertical-rl]">
                  叩门
                </span>
              )}
            </button>
          </div>

          {/* 无框极简输入区 */}
          <form
            ref={formRef}
            onSubmit={mode === "login" ? handleLogin : handleReset}
            className={`login-form-area ${
              isOpen || isDirectMode
                ? "pointer-events-auto"
                : "pointer-events-auto sm:pointer-events-none"
            }`}
          >
            <div key={shakeKey} className={`login-fields space-y-6 ${error ? "shake" : ""}`}>
              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block font-serif-cn text-[11px] tracking-[0.24em] text-(--fg-muted)"
                >
                  邮箱
                </label>
                <div className="border-b border-(--line-subtle) transition-colors duration-300 focus-within:border-[#a8382b]">
                  <input
                    ref={emailRef}
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full select-text bg-transparent py-2 font-serif-cn text-[15px] tracking-wide text-(--fg-ink) placeholder:text-(--fg-muted)/45 focus:outline-none"
                  />
                </div>
              </div>

              {mode === "login" && (
                <div>
                  <label
                    htmlFor="password"
                    className="mb-1.5 block font-serif-cn text-[11px] tracking-[0.24em] text-(--fg-muted)"
                  >
                    密钥
                  </label>
                  <div className="flex items-center border-b border-(--line-subtle) transition-colors duration-300 focus-within:border-[#a8382b]">
                    <input
                      ref={pwdRef}
                      id="password"
                      type={showPwd ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full select-text bg-transparent py-2 font-serif-cn text-[15px] tracking-wide text-(--fg-ink) placeholder:text-(--fg-muted)/45 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? "隐藏密钥" : "显示密钥"}
                      className="shrink-0 cursor-pointer py-1 pl-2.5 pr-0.5 font-serif-cn text-[11px] tracking-[0.16em] text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
                    >
                      {showPwd ? "隐" : "显"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="mt-4 border-l-2 border-[#a8382b] pl-2.5 font-serif-cn text-xs leading-relaxed text-[#a8382b]">
                {error}
              </p>
            )}

            {notice && (
              <p className="mt-4 border-l-2 border-(--fg-ink)/50 pl-2.5 font-serif-cn text-xs leading-relaxed text-(--fg-ink)">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-7 h-10 w-full cursor-pointer rounded-[2px] border border-[#a8382b]/55 bg-[#a8382b]/[0.03] pl-[0.36em] font-serif-cn text-[13px] tracking-[0.36em] text-[#a8382b] transition-all duration-250 hover:border-[#a8382b] hover:bg-[#a8382b] hover:text-[#f5f3ef] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting
                ? "验证中…"
                : mode === "login"
                  ? "入内"
                  : "发送重置邮件"}
            </button>

            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "login" ? "reset" : "login");
                  setError(null);
                  setNotice(null);
                }}
                className="cursor-pointer font-serif-cn text-[11px] tracking-[0.18em] text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
              >
                {mode === "login" ? "忘记密钥" : "返回登录"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* 底部居中极简日月微符 */}
      <button
        ref={celestialRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleTheme();
        }}
        aria-label={theme === "night" ? "切换为日间素雪" : "切换为夜间夜雪"}
        className="pointer-events-auto fixed bottom-7 left-1/2 z-20 inline-flex h-8 w-8 -translate-x-1/2 cursor-pointer items-center justify-center text-(--fg-ink)/45 transition-colors duration-250 hover:text-(--fg-ink)/90 sm:bottom-9"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          className="login-celestial-icon login-celestial-sun"
        >
          <circle cx="12" cy="12" r="4.2" />
          <path
            d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
            strokeLinecap="round"
          />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          className="login-celestial-icon login-celestial-moon"
        >
          <path
            d="M20.2 14.8A8.2 8.2 0 0 1 9.2 3.8a8.2 8.2 0 1 0 11 11Z"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </>
  );
}

export default function LoginPage() {
  return (
    <main className="relative min-h-dvh select-none overflow-hidden">
      <SnowCanvas />
      <Suspense fallback={null}>
        <LoginGateContent />
      </Suspense>
    </main>
  );
}
