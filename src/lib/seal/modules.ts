export type SiteModuleKey = "timeline" | "sound" | "notes" | "todo" | "kb";

export interface SiteModuleMeta {
  key: SiteModuleKey;
  title: string;
  en: string;
  href: string;
  desc: string;
}

export const SITE_MODULES: readonly SiteModuleMeta[] = [
  {
    key: "timeline",
    title: "动态",
    en: "TIMELINE",
    href: "/timeline",
    desc: "私人图文动态与记录",
  },
  {
    key: "sound",
    title: "音乐",
    en: "MUSIC",
    href: "/sound",
    desc: "环境音与网易云歌单播控",
  },
  {
    key: "notes",
    title: "留言",
    en: "NOTES",
    href: "/notes",
    desc: "驻站助手留言板与长期记忆",
  },
  {
    key: "todo",
    title: "待办",
    en: "TODO",
    href: "/todo",
    desc: "日常随手记与待办清单",
  },
  {
    key: "kb",
    title: "知识库",
    en: "KNOWLEDGE",
    href: "/kb",
    desc: "分类整理简介与直达链接",
  },
] as const;

export const SITE_MODULE_KEYS: readonly SiteModuleKey[] = SITE_MODULES.map(
  (m) => m.key,
);

export type SealStateMap = Record<SiteModuleKey, boolean>;

export const DEFAULT_SEAL_STATE: SealStateMap = {
  timeline: true,
  sound: false,
  notes: true,
  todo: false,
  kb: false,
};

export function isSiteModuleKey(value: unknown): value is SiteModuleKey {
  return (
    typeof value === "string" &&
    (SITE_MODULE_KEYS as readonly string[]).includes(value)
  );
}

export function getSiteModuleMeta(key: SiteModuleKey): SiteModuleMeta {
  const found = SITE_MODULES.find((m) => m.key === key);
  if (!found) {
    throw new Error(`Unknown site module: ${key}`);
  }
  return found;
}
