import { Lora } from "next/font/google";
import Link from "next/link";
import { DailyPoemCard } from "@/components/daily-poem-card";
import { SeasonToggle } from "@/components/season-toggle";
import { SignOutButton } from "@/components/sign-out-button";
import { SnowCanvas } from "@/components/snow-canvas";
import { RippleMark } from "@/components/wordmark";

const loraBoldItalic = Lora({
  subsets: ["latin"],
  weight: "700",
  style: "italic",
  display: "swap",
});

const ENTRIES = [
  {
    no: "01",
    title: "动态",
    en: "TIMELINE",
    href: "/timeline",
  },
  {
    no: "02",
    title: "听雪",
    en: "SOUNDSCAPE",
    href: "/sound",
  },
];

export default function HomePage() {
  return (
    <main className="relative min-h-dvh select-none overflow-hidden">
      <SnowCanvas />

      <div className="pointer-events-none relative z-10 mx-auto flex min-h-dvh max-w-[1160px] flex-col justify-between px-7 py-8 sm:px-14 sm:py-12">
        {/* 顶栏：左刊头 + 右昼夜时令切换 */}
        <header className="fade-in flex items-center justify-between border-b border-(--line-subtle) pb-4">
          <div className="text-safe-zone inline-flex items-center gap-2.5 text-(--fg-ink)">
            <RippleMark className="h-5 w-6 opacity-80" />
            <span
              className={`${loraBoldItalic.className} text-sm font-bold italic tracking-[0.18em] text-(--fg-ink)/80`}
            >
              amoter1.com
            </span>
          </div>

          <SeasonToggle />
        </header>

        {/* 中部主视觉：左主栏 + 右诗词栏 */}
        <div className="my-auto grid grid-cols-1 items-center gap-12 py-10 lg:grid-cols-12 lg:gap-16">
          {/* 左栏：以诗为题 + 双入口目录 */}
          <div className="lg:col-span-7">
            <h1 className="text-safe-zone fade-in d1 inline-flex flex-col font-serif-cn text-[24px] leading-[1.6] font-normal tracking-[0.14em] text-(--fg-ink) sm:text-[40px] sm:leading-[1.55] sm:tracking-[0.2em]">
              <span className="whitespace-nowrap">人生到处知何似</span>
              <span className="mt-2 flex items-center pl-[1.2em] sm:mt-3 sm:pl-[1.8em]">
                <span className="whitespace-nowrap">应似飞鸿踏雪泥</span>
              </span>
            </h1>

            {/* 精简双入口列表 */}
            <nav
              aria-label="主入口"
              className="fade-in d2 mt-11 max-w-[460px] divide-y divide-(--line-subtle) border-y border-(--line-subtle)"
            >
              {ENTRIES.map((item) => (
                <Link
                  key={item.no}
                  href={item.href}
                  className="entry pointer-events-auto group flex items-center justify-between py-4 transition-colors"
                >
                  <div className="text-safe-zone flex items-baseline gap-4">
                    <span className="font-serif-cn text-xs tracking-widest text-[#a8382b]/85">
                      {item.no}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span className="font-serif-cn text-base tracking-[0.14em] text-(--fg-ink)">
                        {item.title}
                      </span>
                      <span className="text-[10px] tracking-[0.22em] text-(--fg-muted)/70">
                        {item.en}
                      </span>
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className="relative inline-flex h-5 w-5 items-center justify-center"
                  >
                    <span className="h-4 w-4 scale-75 rounded-full border border-[#a8382b]/50 opacity-0 transition-all duration-300 group-hover:scale-100 group-hover:opacity-100" />
                    <span className="absolute h-[7px] w-[7px] rounded-full bg-[#a8382b]" />
                  </span>
                </Link>
              ))}
            </nav>
          </div>

          {/* 右栏：每日诗词卡片 */}
          <aside className="fade-in d2 lg:col-span-5">
            <DailyPoemCard />
          </aside>
        </div>

        {/* 底栏：F2 三栏中轴对称 */}
        <footer className="fade-in relative flex items-center justify-between border-t border-(--line-subtle) pt-4 text-xs tracking-[0.2em] text-(--fg-muted)">
          <span className="text-safe-zone font-serif-cn">雪泥鸿爪</span>
          <div className="text-safe-zone absolute left-1/2 -translate-x-1/2">
            <SignOutButton />
          </div>
          <span className="text-safe-zone font-serif-cn">踏雪留痕</span>
        </footer>
      </div>
    </main>
  );
}
