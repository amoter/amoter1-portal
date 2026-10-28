import Link from "next/link";
import { SnowCanvas } from "@/components/snow-canvas";

const TIMELINE_URL =
  process.env.NEXT_PUBLIC_TIMELINE_URL || "https://timeline.amoter1.com";

export default function HomePage() {
  return (
    <main className="relative min-h-dvh select-none overflow-hidden">
      <SnowCanvas />

      <div className="pointer-events-none relative z-10 flex min-h-dvh flex-col justify-between px-7 py-8 sm:px-16 sm:py-12">
        <header className="fade-in text-xs tracking-[0.3em] text-(--fg-muted)">
          AMOTER1.COM
        </header>

        <div className="w-full max-w-[360px]">
          <h1 className="text-safe-zone inline-block font-serif-cn fade-in d1 text-5xl font-normal tracking-[0.12em] sm:text-7xl">
            amoter
          </h1>

          <nav
            aria-label="主入口"
            className="fade-in d2 mt-10 border-y border-(--line-subtle)"
          >
            <Link
              href="/timeline"
              className="entry pointer-events-auto flex items-center justify-between py-4 text-lg tracking-wide sm:text-xl"
            >
              <span className="text-safe-zone">动态</span>
              <span className="arrow text-(--fg-muted) opacity-55">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="M13 6l6 6-6 6" />
                </svg>
              </span>
            </Link>
          </nav>
        </div>

        <footer className="fade-in text-xs text-(--fg-muted)">© 2026</footer>
      </div>
    </main>
  );
}
