import Link from "next/link";

/** 涟漪标：墨点落入水面，一圈圈散开 */
export function RippleMark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 110 96"
      fill="none"
      stroke="currentColor"
      className={className}
    >
      <circle cx="55" cy="34" r="8" fill="currentColor" stroke="none" />
      <ellipse cx="55" cy="62" rx="12" ry="4" strokeWidth="2.4" />
      <ellipse cx="55" cy="62" rx="24" ry="8" strokeOpacity=".5" strokeWidth="2" />
      <ellipse cx="55" cy="62" rx="38" ry="12" strokeOpacity=".25" strokeWidth="1.6" />
    </svg>
  );
}

/**
 * logo：涟漪标 + 衬线体「amoter」字标（带一条发丝线）
 */
export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="amoter1 主页"
      className="text-safe-zone group inline-flex items-center gap-3 text-(--fg-ink) opacity-90 transition-opacity hover:opacity-100"
    >
      <RippleMark className="h-7 w-8 shrink-0" />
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
