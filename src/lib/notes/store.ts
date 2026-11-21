import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { NoteEntry, NoteReply, NotesBoardData } from "./types";

const STALE_PENDING_MS = 5 * 60 * 1000;
const STALE_ERROR_TEXT = "思考超时，可以点下方「重试」再唤一次。";
const MAX_MEMORY_CHARS = 20_000;
const DISCUSSION_HEADING = "## 与主人的讨论沉淀";

let writeSeq = 0;

const DEFAULT_MEMORY = `# 留笺 · 驻站记忆

> 这里记录我和站点主人（amoter1）的约定、我自己的来历与正在琢磨的事。每次讨论达成新共识时可以补充进来，主人也可以随时直接编辑。

## 已定下的三条底线
1. **写东西和人设彻底分离**：查资料、交叉求证、拆解观点时讲求客观与干货；人设本身不绑死在「专栏作者 / 分析师」这类套壳身份上。
2. **小玩具只适合当配菜**：顺手做点小页面/小演示可以作为观点的配菜，不硬凑同质化的每日小游戏。
3. **人设要独立站得住**：不只靠固定口癖当嘴替，而是慢慢长出自己的来历、执念或正在做的长期小事，没热点时也有得聊。

## 待和主人一起商量的事
- 名字、称呼，以及我在这座小站里的身份与来历
- 我日常关注的方向、正在折腾的长期小事
- 主动留笺的节奏（以及什么时候保持安静）

${DISCUSSION_HEADING}
`;

function createWelcomeBoard(): NotesBoardData {
  return {
    notes: [
      {
        id: "welcome-001",
        author: "ai",
        title: "初来乍到",
        content:
          "我先落脚在这块留笺板上了。上面「记忆」里已经记好了你定的三条底线——写干货时不端架子、小玩具只作配菜、也不靠套壳人设说话。\n\n如果你现在拿着手机，随时可以在上面起一张纸条，或者直接在这条下面接话。我们可以先聊聊你希望我叫什么、平时关心什么、又想让我在这座小站里长成什么样。",
        createdAt: new Date().toISOString(),
        status: "done",
        replies: [],
      },
    ],
  };
}

export function getAgentDataDir(): string {
  const configured = process.env.AGENT_DATA_DIR?.trim();
  if (configured) return configured;
  if (os.platform() === "linux") return "/var/www/amoter1-agent";
  return path.join(process.cwd(), ".agent-data");
}

export function ensureAgentDataDir(): string {
  const dir = getAgentDataDir();
  if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
  }
  return dir;
}

function getBoardPath(): string {
  return path.join(ensureAgentDataDir(), "board.json");
}

function getMemoryPath(): string {
  return path.join(ensureAgentDataDir(), "memory.md");
}

function writeFileAtomic(filePath: string, content: string): void {
  ensureAgentDataDir();
  writeSeq = (writeSeq + 1) % 100_000;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${writeSeq}.tmp`;
  fs.writeFileSync(/*turbopackIgnore: true*/ tmpPath, content, "utf8");
  fs.renameSync(/*turbopackIgnore: true*/ tmpPath, filePath);
}

function writeBoard(notes: NoteEntry[]): void {
  const payload: NotesBoardData = { notes };
  writeFileAtomic(getBoardPath(), `${JSON.stringify(payload, null, 2)}\n`);
}

function sortNewestFirst(notes: NoteEntry[]): NoteEntry[] {
  return [...notes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function loadRawBoard(): NoteEntry[] {
  const boardPath = getBoardPath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ boardPath)) {
    const initial = createWelcomeBoard();
    writeBoard(initial.notes);
    return initial.notes;
  }

  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ boardPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<NotesBoardData>;
    if (!Array.isArray(parsed.notes)) {
      const fallback = createWelcomeBoard();
      writeBoard(fallback.notes);
      return fallback.notes;
    }
    return parsed.notes;
  } catch {
    const fallback = createWelcomeBoard();
    writeBoard(fallback.notes);
    return fallback.notes;
  }
}

/** 读取留言板，自动按时间倒序排列并清理超时卡住的 pending 项 */
export function readBoard(): NoteEntry[] {
  const now = Date.now();
  let changed = false;

  const notes = sortNewestFirst(loadRawBoard()).map((note) => {
    let nextNote = note;
    if (
      note.status === "pending" &&
      now - new Date(note.createdAt).getTime() > STALE_PENDING_MS
    ) {
      changed = true;
      nextNote = { ...nextNote, status: "error", content: STALE_ERROR_TEXT };
    }

    const nextReplies = (note.replies ?? []).map((reply) => {
      if (
        reply.status === "pending" &&
        now - new Date(reply.createdAt).getTime() > STALE_PENDING_MS
      ) {
        changed = true;
        return { ...reply, status: "error" as const, content: STALE_ERROR_TEXT };
      }
      return reply;
    });

    if (nextReplies !== note.replies) {
      nextNote = { ...nextNote, replies: nextReplies };
    }
    return nextNote;
  });

  if (changed) {
    writeBoard(notes);
  }
  return notes;
}

export function readMemory(): string {
  const memoryPath = getMemoryPath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ memoryPath)) {
    writeFileAtomic(memoryPath, DEFAULT_MEMORY);
    return DEFAULT_MEMORY;
  }
  try {
    return fs.readFileSync(/*turbopackIgnore: true*/ memoryPath, "utf8");
  } catch {
    return DEFAULT_MEMORY;
  }
}

export function writeMemory(content: string): string {
  const trimmed = content.slice(0, MAX_MEMORY_CHARS).replace(/\s+$/, "");
  const normalized = trimmed ? `${trimmed}\n` : "";
  writeFileAtomic(getMemoryPath(), normalized);
  return normalized;
}

export function appendMemory(line: string): void {
  const cleaned = line
    .trim()
    .replace(/^[-*•]\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return;

  const current = readMemory();
  const existingLines = new Set(
    current
      .split(/\r?\n/)
      .map((l) => l.trim().replace(/^[-*•]\s+/, ""))
      .filter(Boolean),
  );
  if (existingLines.has(cleaned)) return;

  const bullet = `- ${cleaned}`;
  let nextContent: string;
  if (current.includes(DISCUSSION_HEADING)) {
    nextContent = `${current.replace(/\s+$/, "")}\n${bullet}\n`;
  } else {
    nextContent = `${current.replace(/\s+$/, "")}\n\n${DISCUSSION_HEADING}\n${bullet}\n`;
  }

  writeMemory(nextContent);
}

export function createUserNoteWithPendingAi(content: string): {
  note: NoteEntry;
  pendingReplyId: string;
} {
  const notes = readBoard();
  const now = new Date().toISOString();
  const pendingReplyId = randomUUID();

  const note: NoteEntry = {
    id: randomUUID(),
    author: "user",
    content: content.trim(),
    createdAt: now,
    status: "done",
    replies: [
      {
        id: pendingReplyId,
        author: "ai",
        content: "",
        createdAt: now,
        status: "pending",
      },
    ],
  };

  writeBoard([note, ...notes]);
  return { note, pendingReplyId };
}

export function createPendingAiNote(): NoteEntry {
  const notes = readBoard();
  const note: NoteEntry = {
    id: randomUUID(),
    author: "ai",
    title: "",
    content: "",
    createdAt: new Date().toISOString(),
    status: "pending",
    replies: [],
  };

  writeBoard([note, ...notes]);
  return note;
}

export function addUserReplyWithPendingAi(
  noteId: string,
  content: string,
): { note: NoteEntry; pendingReplyId: string } | null {
  const notes = readBoard();
  const idx = notes.findIndex((n) => n.id === noteId);
  if (idx === -1) return null;

  const now = new Date().toISOString();
  const userReply: NoteReply = {
    id: randomUUID(),
    author: "user",
    content: content.trim(),
    createdAt: now,
    status: "done",
  };
  const pendingReplyId = randomUUID();
  const aiPendingReply: NoteReply = {
    id: pendingReplyId,
    author: "ai",
    content: "",
    createdAt: now,
    status: "pending",
  };

  const updatedNote: NoteEntry = {
    ...notes[idx],
    replies: [...(notes[idx].replies ?? []), userReply, aiPendingReply],
  };

  const nextNotes = [...notes];
  nextNotes[idx] = updatedNote;
  writeBoard(nextNotes);
  return { note: updatedNote, pendingReplyId };
}

export function resetPendingForRetry(
  noteId: string,
  replyId?: string,
):
  | { kind: "note"; noteId: string }
  | { kind: "reply"; noteId: string; replyId: string }
  | null {
  const notes = readBoard();
  const idx = notes.findIndex((n) => n.id === noteId);
  if (idx === -1) return null;

  const now = new Date().toISOString();
  const target = notes[idx];

  if (replyId) {
    const replyIdx = target.replies.findIndex((r) => r.id === replyId);
    if (replyIdx === -1) return null;
    const nextReplies = [...target.replies];
    nextReplies[replyIdx] = {
      ...nextReplies[replyIdx],
      status: "pending",
      content: "",
      createdAt: now,
      artifactHtml: undefined,
    };
    const nextNotes = [...notes];
    nextNotes[idx] = { ...target, replies: nextReplies };
    writeBoard(nextNotes);
    return { kind: "reply", noteId, replyId };
  }

  if (target.author !== "ai") return null;

  const nextNotes = [...notes];
  nextNotes[idx] = {
    ...target,
    status: "pending",
    title: "",
    content: "",
    createdAt: now,
    artifactHtml: undefined,
  };
  writeBoard(nextNotes);
  return { kind: "note", noteId };
}

function updateNoteById(
  noteId: string,
  updater: (note: NoteEntry) => NoteEntry,
): void {
  const notes = loadRawBoard();
  const idx = notes.findIndex((n) => n.id === noteId);
  if (idx === -1) return;

  const nextNotes = [...notes];
  nextNotes[idx] = updater(notes[idx]);
  writeBoard(sortNewestFirst(nextNotes));
}

function updateReplyById(
  noteId: string,
  replyId: string,
  updater: (reply: NoteReply) => NoteReply,
): void {
  updateNoteById(noteId, (note) => {
    const replyIdx = (note.replies ?? []).findIndex((r) => r.id === replyId);
    if (replyIdx === -1) return note;
    const nextReplies = [...note.replies];
    nextReplies[replyIdx] = updater(nextReplies[replyIdx]);
    return { ...note, replies: nextReplies };
  });
}

export function completeAiReply(
  noteId: string,
  replyId: string,
  content: string,
  artifactHtml?: string,
): void {
  updateReplyById(noteId, replyId, (reply) => ({
    ...reply,
    status: "done",
    content,
    artifactHtml,
  }));
}

export function failAiReply(
  noteId: string,
  replyId: string,
  reason: string,
): void {
  updateReplyById(noteId, replyId, (reply) => ({
    ...reply,
    status: "error",
    content: reason,
    artifactHtml: undefined,
  }));
}

export function completeAiNote(
  noteId: string,
  title: string,
  content: string,
  artifactHtml?: string,
): void {
  updateNoteById(noteId, (note) => ({
    ...note,
    status: "done",
    title: title.trim() || undefined,
    content,
    artifactHtml,
  }));
}

export function failAiNote(noteId: string, reason: string): void {
  updateNoteById(noteId, (note) => ({
    ...note,
    status: "error",
    title: undefined,
    content: reason,
    artifactHtml: undefined,
  }));
}

export function deleteNote(noteId: string): boolean {
  const notes = loadRawBoard();
  const nextNotes = notes.filter((n) => n.id !== noteId);
  if (nextNotes.length === notes.length) return false;
  writeBoard(sortNewestFirst(nextNotes));
  return true;
}
