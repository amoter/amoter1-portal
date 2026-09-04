"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, IconButton } from "@/components/common/icons";

type Message = { tone: "error" | "success"; text: string } | null;

export function UpdatePasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    if (password.length < 10) {
      setMessage({ tone: "error", text: "新密码至少需要 10 位。" });
      return;
    }

    if (password !== confirmation) {
      setMessage({ tone: "error", text: "两次输入的密码不一致。" });
      return;
    }

    setPending(true);
    const response = await fetch("/api/auth/update-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, confirmation }),
    });
    const result = (await response.json()) as { message?: string };

    if (!response.ok) {
      setMessage({
        tone: "error",
        text: result.message ?? "暂时无法更新密码，请重新打开恢复邮件中的链接再试。",
      });
      setPending(false);
      return;
    }

    router.replace("/login?status=password-updated");
    router.refresh();
  }

  return (
    <form className="form-stack" onSubmit={updatePassword}>
      <label className="field-label">
        新密码
        <input
          className="text-input"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={10}
          required
        />
      </label>
      <label className="field-label">
        再次输入新密码
        <input
          className="text-input"
          type="password"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          autoComplete="new-password"
          minLength={10}
          required
        />
      </label>
      <IconButton
        className="primary-button"
        type="submit"
        label={pending ? "正在更新密码" : "更新密码"}
        disabled={pending}
      >
        <CheckIcon />
      </IconButton>
      {message && <p className={`notice ${message.tone}`}>{message.text}</p>}
    </form>
  );
}
