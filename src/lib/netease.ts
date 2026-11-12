import fs from "node:fs/promises";
import path from "node:path";

const SESSION_FILE = path.join(process.cwd(), ".netease-session.json");
export const DEFAULT_PLAYLIST_ID =
  process.env.NETEASE_PLAYLIST_ID?.trim() || "18545162763";

type StoredSession = {
  cookie: string;
  nickname?: string;
  updatedAt: number;
};

export async function getNeteaseCookie(): Promise<string> {
  try {
    const raw = await fs.readFile(SESSION_FILE, "utf8");
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed.cookie) return parsed.cookie;
  } catch {
    // 忽略文件不存在错误
  }

  const musicU = process.env.NETEASE_MUSIC_U?.trim();
  if (musicU) {
    return musicU.includes("MUSIC_U=") ? musicU : `MUSIC_U=${musicU};`;
  }
  return "";
}

export async function saveNeteaseCookie(
  cookie: string,
  nickname?: string
): Promise<void> {
  const data: StoredSession = {
    cookie,
    nickname,
    updatedAt: Date.now(),
  };
  await fs.writeFile(SESSION_FILE, JSON.stringify(data, null, 2), "utf8");
}

export async function clearNeteaseCookie(): Promise<void> {
  await fs.unlink(SESSION_FILE).catch(() => null);
}
