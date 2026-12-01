import Link from "next/link";

/** 网站标志：极简断环星点（05 白底橙点同款矢量标志，圆环自适应昼夜墨色） */
export function RippleMark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="14 20 86 86"
      fill="none"
      className={className}
    >
      <path
        d="M 81.58 53.12 A 25.2 25.2 0 1 1 66.88 38.42 A 10.4 10.4 0 0 0 63.94 43.11 A 19.8 19.8 0 1 0 76.89 56.06 A 10.4 10.4 0 0 0 81.58 53.12 Z"
        fill="currentColor"
      />
      <circle cx="73.91" cy="46.09" r="6.6" fill="#E04836" />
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
