"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { NotesView } from "@/components/notes-view";
import { SeasonToggle } from "@/components/season-toggle";
import { SnowCanvas } from "@/components/snow-canvas";
import type { NoteEntry } from "@/lib/notes/types";

type SealVariant = "a" | "b" | "c";

const VARIANTS: readonly SealVariant[] = ["a", "b", "c"];
const LAST_VARIANT_KEY = "amoter_notes_seal_last";

function pickNextVariant(): SealVariant {
  try {
    const last = sessionStorage.getItem(LAST_VARIANT_KEY) as SealVariant | null;
    const pool = last ? VARIANTS.filter((v) => v !== last) : VARIANTS;
    const picked = pool[Math.floor(Math.random() * pool.length)] ?? "a";
    sessionStorage.setItem(LAST_VARIANT_KEY, picked);
    return picked;
  } catch {
    return "a";
  }
}

function sendLockBeacon() {
  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.sendBeacon === "function"
    ) {
      navigator.sendBeacon("/api/notes/lock");
      return;
    }
  } catch {
    // ignore
  }
  fetch("/api/notes/lock", { method: "POST", keepalive: true }).catch(() => null);
}

interface UnlockedPayload {
  notes: NoteEntry[];
  memory: string;
}

export function NotesSealGate() {
  const [variant, setVariant] = useState<SealVariant>("a");
  const [ready, setReady] = useState(false);

  const [isOpen, setIsOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isDissolving, setIsDissolving] = useState(false);
  const [unlocked, setUnlocked] = useState<UnlockedPayload | null>(null);

  const [pin, setPin] = useState("");
  const [isError, setIsError] = useState(false);
  const [statusMsg, setStatusMsg] = useState("六位口令");
  const [shakeKey, setShakeKey] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pinWrapRef = useRef<HTMLDivElement>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockedRef = useRef(false);

  useEffect(() => {
    unlockedRef.current = Boolean(unlocked);
  }, [unlocked]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setVariant(pickNextVariant());
      setReady(true);
    });
    fetch("/api/notes/lock", { method: "POST" }).catch(() => null);

    const handlePageHide = () => {
      if (unlockedRef.current) {
        sendLockBeacon();
      }
    };
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pagehide", handlePageHide);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
      if (unlockedRef.current) {
        sendLockBeacon();
      }
    };
  }, []);

  const focusInput = useCallback(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const closePrompt = useCallback(() => {
    if (isChecking || unlockedRef.current) return;
    setIsOpen(false);
    setPin("");
    setIsError(false);
    setStatusMsg("六位口令");
    inputRef.current?.blur();
  }, [isChecking]);

  const openPrompt = useCallback(() => {
    if (unlockedRef.current) return;
    if (isOpen) {
      focusInput();
      return;
    }
    setIsOpen(true);
    setPin("");
    setIsError(false);
    setStatusMsg("六位口令");
    setTimeout(focusInput, 120);
  }, [focusInput, isOpen]);

  useEffect(() => {
    if (!isOpen || unlocked) return;

    const onDocPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (pinWrapRef.current?.contains(target)) return;
      closePrompt();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closePrompt();
      }
    };

    document.addEventListener("pointerdown", onDocPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onDocPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closePrompt, isOpen, unlocked]);

  const handleManualReseal = useCallback(() => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    fetch("/api/notes/lock", { method: "POST" }).catch(() => null);
    setUnlocked(null);
    setIsDissolving(false);
    setIsOpen(false);
    setIsChecking(false);
    setPin("");
    setIsError(false);
    setStatusMsg("六位口令");
    setVariant(pickNextVariant());
  }, []);

  const submitPin = useCallback(
    async (code: string) => {
      setIsChecking(true);
      setStatusMsg("校验中...");
      try {
        const res = await fetch("/api/notes/unlock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          notes?: NoteEntry[];
          memory?: string;
          error?: string;
        } | null;

        if (
          res.ok &&
          data?.ok &&
          Array.isArray(data.notes) &&
          typeof data.memory === "string"
        ) {
          inputRef.current?.blur();
          setIsDissolving(true);
          const payload: UnlockedPayload = {
            notes: data.notes,
            memory: data.memory,
          };
          unlockTimerRef.current = setTimeout(() => {
            setUnlocked(payload);
            setIsOpen(false);
            setIsChecking(false);
            setIsDissolving(false);
            setPin("");
          }, 440);
          return;
        }

        setIsError(true);
        setShakeKey((k) => k + 1);
        setStatusMsg(data?.error || "口令不符");

        resetTimerRef.current = setTimeout(() => {
          setPin("");
          setIsError(false);
          setIsChecking(false);
          setStatusMsg("六位口令");
          focusInput();
        }, 720);
      } catch {
        setIsError(true);
        setShakeKey((k) => k + 1);
        setStatusMsg("网络异常，请重试");

        resetTimerRef.current = setTimeout(() => {
          setPin("");
          setIsError(false);
          setIsChecking(false);
          setStatusMsg("六位口令");
          focusInput();
        }, 720);
      }
    },
    [focusInput],
  );

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isOpen || isChecking || unlocked) return;
    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
    setPin(digits);
    setIsError(false);
    if (digits.length === 6) {
      void submitPin(digits);
    }
  };

  if (unlocked) {
    return (
      <NotesView
        initialNotes={unlocked.notes}
        initialMemory={unlocked.memory}
        onReseal={handleManualReseal}
      />
    );
  }

  return (
    <main className="relative flex min-h-dvh select-none flex-col justify-between overflow-hidden">
      <SnowCanvas />

      <input
        ref={inputRef}
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={6}
        autoComplete="one-time-code"
        aria-label="六位数字启封口令"
        value={pin}
        onChange={handlePinChange}
        className="fixed -top-[9999px] -left-[9999px] h-px w-px text-[16px] opacity-0"
      />

      <div className="pointer-events-none relative z-10 mx-auto flex min-h-dvh w-full max-w-[1160px] flex-col justify-between px-7 py-8 sm:px-14 sm:py-12">
        {/* 顶栏 */}
        <header className="fade-in flex items-center justify-between border-b border-(--line-subtle) pb-4">
          <Link
            href="/"
            className="text-safe-zone pointer-events-auto font-serif-cn text-xs tracking-[0.22em] text-(--fg-muted) transition-colors hover:text-(--fg-ink)"
          >
            ← 返回主页
          </Link>
          <SeasonToggle />
        </header>

        {/* 中央「封」门扉舞台 */}
        <div
          data-seal-variant={variant}
          className={`seal-stage relative flex flex-1 items-center justify-center ${
            isOpen ? "open" : ""
          } ${isDissolving ? "dissolving" : ""} ${
            ready ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="relative flex h-[240px] w-full max-w-[340px] items-center justify-center">
            <span className="seal-wing left" aria-hidden="true" />
            <span className="seal-wing right" aria-hidden="true" />

            <span className="shutter-seam left" aria-hidden="true" />
            <span className="shutter-seam right" aria-hidden="true" />

            <span className="cadence-band upper" aria-hidden="true" />
            <span className="cadence-band lower" aria-hidden="true" />

            <button
              ref={triggerRef}
              type="button"
              onClick={openPrompt}
              aria-label="点击输入口令以启封留笺"
              className="seal-trigger pointer-events-auto"
            >
              <span className="seal-glyph">封</span>
            </button>

            <div
              ref={pinWrapRef}
              onClick={() => {
                if (isOpen) focusInput();
              }}
              className="seal-pin-reveal flex flex-col items-center"
            >
              <div
                key={shakeKey}
                className={`seal-pin-row ${isError ? "shake" : ""}`}
              >
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const isFilled = idx < pin.length;
                  const isActive =
                    !isError &&
                    isOpen &&
                    idx === Math.min(pin.length, 5) &&
                    pin.length < 6;
                  const hasErr = isError && idx < pin.length;
                  return (
                    <div
                      key={idx}
                      className={`seal-pin-slot ${isFilled ? "filled" : ""} ${
                        isActive ? "active" : ""
                      } ${hasErr ? "error" : ""}`}
                    >
                      <span className="seal-pin-dot" />
                      <span className="seal-pin-line" />
                    </div>
                  );
                })}
              </div>

              <div
                className={`mt-3.5 h-[18px] pl-[0.24em] text-center font-serif-cn text-[11px] tracking-[0.24em] transition-colors duration-200 ${
                  isError ? "text-[#a8382b]" : "text-(--fg-muted)"
                }`}
              >
                {statusMsg}
              </div>
            </div>
          </div>
        </div>

        {/* 底部留白对称 */}
        <footer className="fade-in flex items-center justify-between border-t border-(--line-subtle) pt-4 text-xs tracking-[0.2em] text-(--fg-muted)">
          <span className="text-safe-zone font-serif-cn">雪泥鸿爪</span>
          <span className="text-[11px] tracking-[0.22em] opacity-70">缄封</span>
        </footer>
      </div>
    </main>
  );
}
