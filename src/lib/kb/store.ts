import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ensureAgentDataDir } from "@/lib/notes/store";
import type { KbEntry, KbEntryMeta, KbIndexData, KbSource } from "./types";

const MAX_TITLE_CHARS = 200;
const MAX_CATEGORY_CHARS = 40;
const MAX_SUMMARY_CHARS = 600;
const MAX_BODY_CHARS = 120_000;
const MAX_URL_CHARS = 2000;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;

let writeSeq = 0;

function ensureKbDirs(): { root: string; docsDir: string } {
  const root = path.join(ensureAgentDataDir(), "kb");
  const docsDir = path.join(root, "docs");
  if (!fs.existsSync(/*turbopackIgnore: true*/ docsDir)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ docsDir, { recursive: true });
  }
  return { root, docsDir };
}

function getIndexPath(): string {
  return path.join(ensureKbDirs().root, "index.json");
}

function getDocFilePath(slug: string): string {
  if (!SLUG_RE.test(slug)) {
    throw new Error("Invalid slug");
  }
  return path.join(ensureKbDirs().docsDir, `${slug}.md`);
}

function writeFileAtomic(filePath: string, content: string): void {
  ensureKbDirs();
  writeSeq = (writeSeq + 1) % 100_000;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${writeSeq}.tmp`;
  fs.writeFileSync(/*turbopackIgnore: true*/ tmpPath, content, "utf8");
  fs.renameSync(/*turbopackIgnore: true*/ tmpPath, filePath);
}

function sanitizeSource(raw: unknown, externalUrl?: string): KbSource {
  if (raw === "agy" || raw === "gemini" || raw === "manual") return raw;
  if (externalUrl && externalUrl.includes("gemini.google.com")) return "gemini";
  return "manual";
}

function sanitizeExternalUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().slice(0, MAX_URL_CHARS);
  if (!trimmed) return undefined;
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return undefined;
}

function sanitizeTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .filter((item): item is string => typeof item === "string")
          .map((t) => t.trim().replace(/^#/, "").slice(0, 24))
          .filter(Boolean),
      ),
    ).slice(0, 8);
  }
  if (typeof raw === "string") {
    return Array.from(
      new Set(
        raw
          .split(/[,，\s]+/)
          .map((t) => t.trim().replace(/^#/, "").slice(0, 24))
          .filter(Boolean),
      ),
    ).slice(0, 8);
  }
  return [];
}

function buildSlug(preferred: unknown, existingSlugs: Set<string>): string {
  let candidate = "";
  if (typeof preferred === "string") {
    candidate = preferred
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 64);
  }

  if (!candidate || !SLUG_RE.test(candidate)) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    candidate = `${y}${m}${d}-${randomBytes(3).toString("hex")}`;
  }

  if (!existingSlugs.has(candidate)) {
    return candidate;
  }

  for (let i = 2; i < 100; i++) {
    const withNum = `${candidate.slice(0, 72)}-${i}`;
    if (!existingSlugs.has(withNum)) return withNum;
  }
  return `${candidate.slice(0, 66)}-${randomBytes(3).toString("hex")}`;
}

function sortIndex(docs: KbEntryMeta[]): KbEntryMeta[] {
  return [...docs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function writeKbIndex(docs: KbEntryMeta[]): void {
  const payload: KbIndexData = { docs: sortIndex(docs) };
  writeFileAtomic(getIndexPath(), `${JSON.stringify(payload, null, 2)}\n`);
}

export function isValidKbSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

export function readKbIndex(): KbEntryMeta[] {
  const indexPath = getIndexPath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ indexPath)) {
    writeKbIndex([]);
    return [];
  }
  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ indexPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<KbIndexData>;
    if (!Array.isArray(parsed.docs)) return [];
    return sortIndex(parsed.docs);
  } catch {
    return [];
  }
}

export function readKbDoc(slug: string): KbEntry | null {
  if (!isValidKbSlug(slug)) return null;
  const docs = readKbIndex();
  const meta = docs.find((d) => d.slug === slug);
  if (!meta) return null;

  const docPath = getDocFilePath(slug);
  let body = "";
  if (fs.existsSync(/*turbopackIgnore: true*/ docPath)) {
    try {
      body = fs.readFileSync(/*turbopackIgnore: true*/ docPath, "utf8");
    } catch {
      body = "";
    }
  }
  return { ...meta, body };
}

export function listKbCategories(docs: KbEntryMeta[]): Array<{
  name: string;
  count: number;
}> {
  const map = new Map<string, number>();
  for (const doc of docs) {
    const cat = doc.category || "未分类";
    map.set(cat, (map.get(cat) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
}

export function searchKbIndex(params?: {
  q?: string;
  category?: string;
}): KbEntryMeta[] {
  const docs = readKbIndex();
  const cat = params?.category?.trim();
  const q = params?.q?.trim().toLowerCase();

  return docs.filter((doc) => {
    if (cat && cat !== "全部" && doc.category !== cat) return false;
    if (!q) return true;
    const metaHay = `${doc.title} ${doc.summary} ${doc.category} ${doc.tags.join(" ")} ${doc.conversationId || ""} ${doc.conversationTitle || ""}`.toLowerCase();
    if (metaHay.includes(q)) return true;

    // 元信息未命中时再检正文
    try {
      const docPath = getDocFilePath(doc.slug);
      if (fs.existsSync(/*turbopackIgnore: true*/ docPath)) {
        const body = fs.readFileSync(/*turbopackIgnore: true*/ docPath, "utf8");
        return body.toLowerCase().includes(q);
      }
    } catch {
      // ignore
    }
    return false;
  });
}

export function createKbDoc(input: {
  title: string;
  slug?: string;
  category?: string;
  source?: KbSource;
  summary?: string;
  body?: string;
  tags?: string[] | string;
  externalUrl?: string;
  conversationId?: string;
  conversationTitle?: string;
}): KbEntry | null {
  const title = input.title.trim().slice(0, MAX_TITLE_CHARS);
  if (!title) return null;

  const docs = readKbIndex();
  const existingSlugs = new Set(docs.map((d) => d.slug));
  const slug = buildSlug(input.slug, existingSlugs);

  const externalUrl = sanitizeExternalUrl(input.externalUrl);
  const source = sanitizeSource(input.source, externalUrl);
  const category =
    input.category?.trim().slice(0, MAX_CATEGORY_CHARS) || "随记归档";
  const body = (input.body || "").slice(0, MAX_BODY_CHARS).replace(/\s+$/, "");
  const fallbackSummary = body
    .replace(/^#+\s*/gm, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
  const summary =
    input.summary?.trim().slice(0, MAX_SUMMARY_CHARS) || fallbackSummary || "";

  const now = new Date().toISOString();
  const meta: KbEntryMeta = {
    slug,
    title,
    category,
    source,
    summary,
    tags: sanitizeTags(input.tags),
    externalUrl,
    conversationId: input.conversationId?.trim().slice(0, 120) || undefined,
    conversationTitle:
      input.conversationTitle?.trim().slice(0, 160) || undefined,
    createdAt: now,
    updatedAt: now,
  };

  writeFileAtomic(getDocFilePath(slug), body ? `${body}\n` : "");
  writeKbIndex([meta, ...docs]);
  return { ...meta, body };
}

export function updateKbDoc(
  slug: string,
  patch: {
    title?: string;
    category?: string;
    source?: KbSource;
    summary?: string;
    body?: string;
    tags?: string[] | string;
    externalUrl?: string | null;
    conversationId?: string | null;
    conversationTitle?: string | null;
  },
): KbEntry | null {
  if (!isValidKbSlug(slug)) return null;
  const docs = readKbIndex();
  const idx = docs.findIndex((d) => d.slug === slug);
  if (idx === -1) return null;

  const current = docs[idx];
  const existingFull = readKbDoc(slug);
  const nextBody =
    typeof patch.body === "string"
      ? patch.body.slice(0, MAX_BODY_CHARS).replace(/\s+$/, "")
      : (existingFull?.body ?? "");

  const nextExternalUrl =
    patch.externalUrl === null
      ? undefined
      : typeof patch.externalUrl === "string"
        ? sanitizeExternalUrl(patch.externalUrl)
        : current.externalUrl;

  const nextMeta: KbEntryMeta = {
    ...current,
    title:
      typeof patch.title === "string"
        ? patch.title.trim().slice(0, MAX_TITLE_CHARS) || current.title
        : current.title,
    category:
      typeof patch.category === "string"
        ? patch.category.trim().slice(0, MAX_CATEGORY_CHARS) || current.category
        : current.category,
    source: patch.source
      ? sanitizeSource(patch.source, nextExternalUrl)
      : current.source,
    summary:
      typeof patch.summary === "string"
        ? patch.summary.trim().slice(0, MAX_SUMMARY_CHARS)
        : current.summary,
    tags: patch.tags !== undefined ? sanitizeTags(patch.tags) : current.tags,
    externalUrl: nextExternalUrl,
    conversationId:
      patch.conversationId === null
        ? undefined
        : typeof patch.conversationId === "string"
          ? patch.conversationId.trim().slice(0, 120) || undefined
          : current.conversationId,
    conversationTitle:
      patch.conversationTitle === null
        ? undefined
        : typeof patch.conversationTitle === "string"
          ? patch.conversationTitle.trim().slice(0, 160) || undefined
          : current.conversationTitle,
    updatedAt: new Date().toISOString(),
  };

  if (typeof patch.body === "string") {
    writeFileAtomic(getDocFilePath(slug), nextBody ? `${nextBody}\n` : "");
  }

  const nextDocs = [...docs];
  nextDocs[idx] = nextMeta;
  writeKbIndex(nextDocs);
  return { ...nextMeta, body: nextBody };
}

export function deleteKbDoc(slug: string): boolean {
  if (!isValidKbSlug(slug)) return false;
  const docs = readKbIndex();
  const nextDocs = docs.filter((d) => d.slug !== slug);
  if (nextDocs.length === docs.length) return false;

  writeKbIndex(nextDocs);
  try {
    const docPath = getDocFilePath(slug);
    if (fs.existsSync(/*turbopackIgnore: true*/ docPath)) {
      fs.unlinkSync(/*turbopackIgnore: true*/ docPath);
    }
  } catch {
    // ignore file cleanup errors
  }
  return true;
}
