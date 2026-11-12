"use client";

import { useEffect, useState } from "react";

interface PoemItem {
  verse: [string, string];
  author: string;
  title: string;
  seal: string;
}

const POEMS: PoemItem[] = [
  {
    verse: ["不向长安路上行，却教山寺厌逢迎。", "味无味处求吾乐，材不材间过此生。"],
    author: "宋 · 辛弃疾",
    title: "《鹧鸪天·博山寺作》",
    seal: "自适",
  },
  {
    verse: ["行到水穷处，坐看云起时。", "偶然值林叟，谈笑无还期。"],
    author: "唐 · 王维",
    title: "《终南别业》",
    seal: "澄怀",
  },
  {
    verse: ["已讶衾枕冷，复见窗户明。", "夜深知雪重，时闻折竹声。"],
    author: "唐 · 白居易",
    title: "《夜雪》",
    seal: "听雪",
  },
  {
    verse: ["四顾山光接水光，凭栏十里芰荷香。", "清风明月无人管，并作南楼一味凉。"],
    author: "宋 · 黄庭坚",
    title: "《鄂州南楼书事》",
    seal: "一味",
  },
  {
    verse: ["矮纸斜行闲作草，晴窗细乳戏分茶。", "素衣莫起风尘叹，犹及清明可到家。"],
    author: "宋 · 陆游",
    title: "《临安春雨初霁》",
    seal: "晴窗",
  },
  {
    verse: ["夜阑风静縠纹平。", "小舟从此逝，江海寄余生。"],
    author: "宋 · 苏轼",
    title: "《临江仙·夜归临皋》",
    seal: "自在",
  },
  {
    verse: ["日暮苍山远，天寒白屋贫。", "柴门闻犬吠，风雪夜归人。"],
    author: "唐 · 刘长卿",
    title: "《逢雪宿芙蓉山主人》",
    seal: "夜归",
  },
  {
    verse: ["野水纵横漱屋除，午窗残梦鸟相呼。", "春风日日吹香草，山北山南路欲无。"],
    author: "宋 · 王安石",
    title: "《悟真院》",
    seal: "午梦",
  },
  {
    verse: ["微雨霭芳原，春鸠鸣何处。", "归来掩重门，春草生闲步。"],
    author: "唐 · 韦应物",
    title: "《东郊》",
    seal: "闲适",
  },
  {
    verse: ["寒波淡淡起，白鸟悠悠下。", "怀归人自急，物态本闲暇。"],
    author: "金 · 元好问",
    title: "《颖亭留别》",
    seal: "闲暇",
  },
  {
    verse: ["别院深深夏席清，石榴开遍透帘明。", "树阴满地日当午，梦觉流莺时一声。"],
    author: "宋 · 苏舜钦",
    title: "《夏意》",
    seal: "清昼",
  },
  {
    verse: ["悲欢离合总无情，一任阶前、点滴到天明。", "而今听雨僧庐下，鬓已星星也。"],
    author: "宋 · 蒋捷",
    title: "《虞美人·听雨》",
    seal: "听雨",
  },
];

/** 使用浏览器原生 Intl 计算农历日期（如：丙午年 · 十月初二） */
function formatChineseLunarDate(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat("zh-CN-u-ca-chinese", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).formatToParts(date);

    const year = parts.find((p) => p.type === "year")?.value || "";
    const month = parts.find((p) => p.type === "month")?.value || "";
    const day = parts.find((p) => p.type === "day")?.value || "";

    const dayNum = Number(day);
    const cnNums = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
    let dayStr = day;
    if (!Number.isNaN(dayNum) && dayNum >= 1 && dayNum <= 30) {
      if (dayNum <= 10) dayStr = "初" + cnNums[dayNum];
      else if (dayNum < 20) dayStr = "十" + cnNums[dayNum - 10];
      else if (dayNum === 20) dayStr = "二十";
      else if (dayNum < 30) dayStr = "廿" + cnNums[dayNum - 20];
      else dayStr = "三十";
    }

    return `${year}年 · ${month}${dayStr}`;
  } catch {
    return "岁末 · 冬月";
  }
}

export function DailyPoemCard() {
  const [index, setIndex] = useState(0);
  const [lunarStr, setLunarStr] = useState("孟冬 · 素笺");

  useEffect(() => {
    const now = new Date();
    const daySeed =
      now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate();
    setIndex(daySeed % POEMS.length);
    setLunarStr(formatChineseLunarDate(now));
  }, []);

  const poem = POEMS[index];

  const handleNextPoem = () => {
    setIndex((prev) => (prev + 1) % POEMS.length);
  };

  return (
    <div className="text-safe-zone relative ml-auto max-w-[380px] rounded-xs border border-(--line-subtle) bg-(--bg-card) p-6 backdrop-blur-[2px] transition-colors duration-300 sm:p-8">
      {/* 卡片顶栏：农历日期 + 签印 */}
      <div className="flex items-center justify-between border-b border-(--line-subtle) pb-3 text-xs tracking-[0.18em] text-(--fg-muted)">
        <span className="font-serif-cn">{lunarStr}</span>
        <span className="inline-flex items-center rounded-[2px] border border-[#a8382b]/45 px-1.5 py-0.5 font-serif-cn text-[11px] tracking-widest text-[#a8382b]">
          {poem.seal}
        </span>
      </div>

      {/* 诗句主干 */}
      <div className="mt-6 space-y-2.5 font-serif-cn text-[16px] leading-[1.9] tracking-[0.08em] text-(--fg-ink) sm:text-[17px]">
        <p>{poem.verse[0]}</p>
        <p>{poem.verse[1]}</p>
      </div>

      {/* 底栏：左下印章式换诗按钮 + 右下出处 */}
      <div className="mt-6 flex items-center justify-between pt-2 text-xs tracking-[0.14em] text-(--fg-muted)">
        <button
          type="button"
          onClick={handleNextPoem}
          aria-label="切换下一首诗词"
          className="pointer-events-auto inline-flex cursor-pointer items-center justify-center rounded-[2px] border border-[#a8382b]/45 px-1.5 py-0.5 font-serif-cn text-[11px] tracking-widest text-[#a8382b] transition-all duration-200 hover:border-[#a8382b] hover:bg-[#a8382b]/10 active:scale-95"
        >
          换笺
        </button>
        <span className="font-serif-cn">
          —— {poem.author} {poem.title}
        </span>
      </div>
    </div>
  );
}
