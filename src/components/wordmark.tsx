import Link from "next/link";

/** 网站标志：朱红几何 a（C2 方案） */
export function RippleMark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 96"
      fill="none"
      className={className}
    >
      <circle
        cx="43"
        cy="52"
        r="17"
        fill="none"
        stroke="#a8382b"
        strokeWidth="9"
      />
      <rect
        x="56.5"
        y="29"
        width="9"
        height="40"
        rx="4.5"
        fill="#a8382b"
      />
      <circle cx="43" cy="52" r="5" fill="#a8382b" />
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
