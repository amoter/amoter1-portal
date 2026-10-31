import Link from "next/link";

/**
 * 字标 logo：衬线体「amoter」+ 一条发丝线（样稿 G）
 */
export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="amoter1 主页"
      className="text-safe-zone group inline-flex flex-col items-start text-(--fg-ink) opacity-90 transition-opacity hover:opacity-100"
    >
      <span className="font-serif-cn text-[20px] leading-none tracking-[0.3em]">
        amoter
      </span>
      <span
        aria-hidden="true"
        className="mt-2 block h-px w-full bg-(--fg-muted) transition-colors group-hover:bg-(--fg-ink)"
      />
    </Link>
  );
}
