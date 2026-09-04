"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, ChevronLeftIcon, IconButton } from "@/components/common/icons";

type Message = { tone: "error" | "success"; text: string } | null;
type Mode = "login" | "reset";

export function LoginForm({
  configured,
  initialMessage = null,
}: {
  configured: boolean;
  initialMessage?: Message;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<Message>(
    configured ? initialMessage : { tone: "error", text: "网站尚未完成 Supabase 配置。" },
  );

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);

    try {
      const response = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        throw new Error(result.message ?? "邮箱或密码不正确。");
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "暂时无法登录，请稍后重试。",
      });
      setPending(false);
    }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);

    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        throw new Error(result.message ?? "暂时无法发送重置邮件，请稍后重试。");
      }

      setMessage({
        tone: "success",
        text: result.message ?? "如果该邮箱获准且账户存在，密码重置邮件已经发送。",
      });
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "暂时无法发送重置邮件，请稍后重试。",
      });
    } finally {
      setPending(false);
    }
  }

  if (mode === "reset") {
    return (
      <form className="form-stack" onSubmit={requestPasswordReset}>
        <label className="field-label">
          邮箱地址
          <input
            className="text-input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </label>
        <button
          className="primary-button login-submit"
          type="submit"
          disabled={pending || !configured}
          aria-label={pending ? "正在发送密码重置邮件" : "发送密码重置邮件"}
        >
          <span>{pending ? "发送中…" : "发送重置邮件"}</span>
          <ArrowRightIcon size={17} />
        </button>
        <IconButton
          className="text-button"
          label="返回密码登录"
          onClick={() => {
            setMode("login");
            setMessage(null);
          }}
        >
          <ChevronLeftIcon />
        </IconButton>
        {message && <p className={`notice ${message.tone}`}>{message.text}</p>}
        <p className="login-hint">重置链接仅发送给获准访问的邮箱。</p>
      </form>
    );
  }

  return (
    <form className="form-stack" onSubmit={signIn}>
      <label className="field-label">
        邮箱地址
        <input
          className="text-input"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          placeholder="you@example.com"
          required
        />
      </label>
      <label className="field-label">
        密码
        <input
          className="text-input"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          minLength={10}
          required
        />
      </label>
      <button
        className="primary-button login-submit"
        type="submit"
        disabled={pending || !configured}
        aria-label={pending ? "正在登录" : "进入私人空间"}
      >
        <span>{pending ? "进入中…" : "进入"}</span>
        <ArrowRightIcon size={17} />
      </button>
      <button
        className="text-button login-secondary-link"
        type="button"
        aria-label="找回密码"
        onClick={() => {
          setMode("reset");
          setMessage(null);
        }}
      >
        找回密码
      </button>
      {message && <p className={`notice ${message.tone}`}>{message.text}</p>}
      <p className="login-hint">仅限获准的邮箱访问。</p>
    </form>
  );
}
