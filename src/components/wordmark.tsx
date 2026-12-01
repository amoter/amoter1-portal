import Link from "next/link";

/** 网站标志：05 · 双痕回流（圆环/双刃自适应昼夜墨色，中心一点朱砂） */
export function RippleMark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="18 18 84 84"
      fill="none"
      className={className}
    >
      <path
        d="M 30 69 C 25 42 46 25 75 30 C 61 38 50 46 44 58 C 40 66 35 72 30 69 Z"
        fill="currentColor"
      />
      <path
        d="M 90 51 C 95 78 74 95 45 90 C 59 82 70 74 76 62 C 80 54 85 48 90 51 Z"
        fill="currentColor"
      />
      <circle cx="60" cy="60" r="6.8" fill="#DF4B35" />
    </svg>
  );
}

/**
 * logo：网站标志 + 衬线体「amoter」字标（带一条发丝线）
 */
export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="amoter1 主页"
      className="text-safe-zone group inline-flex items-center gap-2.5 text-(--fg-ink) opacity-90 transition-opacity hover:opacity-100"
    >
      <RippleMark className="h-7 w-7 shrink-0" />
      <span className="inline-flex flex-col items-start">
        <span className="font-serif-cn text-[20px] leading-none tracking-[0.3em]">
          amoter
        </span>
        <span
          aria-hidden="true"
          className="mt-2 block h-px w-full bg-(--fg-muted) transition-colors group-hover:bg-(--fg-ink)"
        />
      </span>
    </Link>
  );
}
