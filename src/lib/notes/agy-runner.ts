import { spawn } from "node:child_process";
import os from "node:os";
import {
  appendMemory,
  completeAiNote,
  completeAiReply,
  ensureAgentDataDir,
  failAiNote,
  failAiReply,
  readBoard,
  readMemory,
} from "./store";
import type { NoteEntry } from "./types";

const DEFAULT_MODEL = "gemini-pro-orchestrator-neon";
const DEFAULT_AGY_BIN = "/root/.local/bin/agy";
const HARD_TIMEOUT_MS = 260_000;
const MAX_ARTIFACT_HTML_CHARS = 60_000;

const globalForAgy = globalThis as typeof globalThis & {
  __amoterAgyQueue?: Promise<void>;
};

interface AgyReplyPayload {
  reply?: string;
  memoryAppend?: string;
  artifactHtml?: string;
}

interface AgyNotePayload {
  title?: string;
  content?: string;
  memoryAppend?: string;
  artifactHtml?: string;
}

function enqueueTask(task: () => Promise<void>): void {
  const prev = globalForAgy.__amoterAgyQueue ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(() => task())
    .catch((err) => {
      console.error("[agy-runner] queued task failed:", err);
    });
  globalForAgy.__amoterAgyQueue = next;
}

function formatBeijingNow(): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date());
}

function sanitizeArtifactHtml(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_ARTIFACT_HTML_CHARS) return undefined;
  return trimmed;
}

function sanitizePlainFallback(raw: string): string {
  return raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function parseAgyJson<T>(raw: string): T | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // 尝试提取被 Markdown 代码块包裹的 JSON
  }

  const fenceMatches = trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi);
  for (const match of fenceMatches) {
    const inner = match[1]?.trim();
    if (!inner) continue;
    try {
      return JSON.parse(inner) as T;
    } catch {
      // 继续尝试下一个代码块或裸括号范围
    }
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
    } catch {
      return null;
    }
  }

  return null;
}

function runAgyPrompt(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const agyBin = process.env.AGY_BIN?.trim() || DEFAULT_AGY_BIN;
    const model = process.env.AGY_NOTES_MODEL?.trim() || DEFAULT_MODEL;
    const cwd = ensureAgentDataDir();

    const basePath =
      process.env.PATH ||
      "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin";
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: process.env.HOME || "/root",
      PATH:
        os.platform() === "linux"
          ? `/root/.local/bin:${basePath}`
          : basePath,
      // systemd 等无 TTY 环境下必须显式提供 SSH_CONNECTION，避免 agy 尝试拉起系统钥匙串
      SSH_CONNECTION:
        process.env.SSH_CONNECTION || "127.0.0.1 12345 127.0.0.1 22",
    };

    let settled = false;
    let stdout = "";
    let stderr = "";
    let forceKillTimer: NodeJS.Timeout | undefined;

    const child = spawn(
      /*turbopackIgnore: true*/ agyBin,
      [
        "--model",
        model,
        "--disable-slash-commands",
        "--print-timeout",
        "240s",
        "-p",
        prompt,
      ],
      {
        cwd,
        env,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    const cleanupTimers = (hardTimer: NodeJS.Timeout) => {
      clearTimeout(hardTimer);
      if (forceKillTimer) clearTimeout(forceKillTimer);
    };

    const hardTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGTERM");
      forceKillTimer = setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {
          // 进程已退出时忽略
        }
      }, 3_000);
      reject(new Error("思考超时，请稍后点「重试」。"));
    }, HARD_TIMEOUT_MS);

    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      stdout += chunk;
    });

    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk: string) => {
      stderr += chunk;
    });

    child.on("error", (err: NodeJS.ErrnoException) => {
      if (settled) return;
      settled = true;
      cleanupTimers(hardTimer);
      if (err.code === "ENOENT") {
        reject(
          new Error(
            "当前环境未找到 agy 命令（部署到云服务器后即可正常自动回复）。",
          ),
        );
        return;
      }
      console.error("[agy-runner] spawn error:", err.message);
      reject(new Error("调用驻站助手时出现异常，请稍后点「重试」。"));
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      cleanupTimers(hardTimer);

      const trimmedOut = stdout.trim();
      if (code === 0 && trimmedOut) {
        resolve(trimmedOut);
        return;
      }

      if (stderr.trim()) {
        console.error(
          `[agy-runner] agy exited with code ${String(code)}:`,
          stderr.trim().slice(0, 600),
        );
      }
      if (code === 3) {
        reject(
          new Error("这次它查资料或思量得太久超时了，可以点「重试」再唤一次。"),
        );
        return;
      }
      reject(
        new Error(
          `驻站助手暂时没能接上话（退出码 ${code ?? "未知"}），可以点「重试」。`,
        ),
      );
    });
  });
}

function summarizeOtherNotes(notes: NoteEntry[], excludeId?: string): string {
  const recent = notes.filter((n) => n.id !== excludeId).slice(0, 5);
  if (recent.length === 0) return "暂无其他留笺。";

  return recent
    .map((n) => {
      const who = n.author === "ai" ? "你自己" : "主人";
      const heading = n.title ? `《${n.title}》` : "";
      const bodySnippet = (n.content || "").replace(/\s+/g, " ").slice(0, 120);
      const replyCount = n.replies?.length ?? 0;
      return `- [${who}] ${heading}${bodySnippet || "（空）"}（${replyCount} 条接话）`;
    })
    .join("\n");
}

function formatThreadForPrompt(note: NoteEntry): string {
  const starter = note.author === "ai" ? "你自己" : "主人";
  const lines = [
    `[主笺 · ${starter}]（${note.createdAt}）${note.title ? `《${note.title}》` : ""}`,
    note.content,
  ];

  for (const reply of note.replies ?? []) {
    if (reply.status === "pending") continue;
    if (reply.status === "error" && !reply.content) continue;
    const who = reply.author === "ai" ? "你自己" : "主人";
    lines.push(`\n[${who}接话]（${reply.createdAt}）\n${reply.content}`);
  }

  return lines.join("\n");
}

function buildReplyPrompt(
  memory: string,
  targetNote: NoteEntry,
  otherNotesSummary: string,
): string {
  return `你是个人网站 amoter1.com「留笺」板块里的驻站助手。现在是北京时间 ${formatBeijingNow()}。

下面是你和站点主人共用的长期记忆（memory.md）：
<memory>
${memory}
</memory>

近期板上的其他留笺概览：
<recent_notes>
${otherNotesSummary}
</recent_notes>

现在主人正在下面这条留笺里和你对话，请你自然地接下去回一条信：
<current_thread>
${formatThreadForPrompt(targetNote)}
</current_thread>

要求：
1. 用简体中文，像一个有独立思考、真诚克制的同伴，不要客服套话、不要感叹号刷屏、不要堆砌冗长的小标题和大列表。
2. 遵循记忆里的底线；如果主人正在和你商量你的名字、来历、关注方向或相处方式，直接坦诚地给出有想法的回应，不要敷衍。
3. 上下文已完整提供，禁止调用任何本地文件查看、目录扫描或终端命令工具；日常对话或商量想法时直接作答，仅在确实需要核实外部事实时才做一次简短联网搜索，并分清核实过的事实与你的个人看法。
4. 严格输出单个 JSON 对象（不要额外包裹说明文字）：
{
  "reply": "给主人的回复正文",
  "memoryAppend": "仅当这次对话明确形成了值得长期记住的新共识、设定或偏好时，用简短一句话概括；没有就留空字符串",
  "artifactHtml": "仅当小互动或轻量可视化确实有助于表达时提供完整独立 HTML 字符串，绝大多数日常对话请留空字符串"
}`;
}

function buildProactiveNotePrompt(
  memory: string,
  recentSummary: string,
  topicHint?: string,
): string {
  const hintBlock = topicHint
    ? `\n主人这次顺带给你的提示是：「${topicHint}」\n`
    : "";

  return `你是个人网站 amoter1.com「留笺」板块里的驻站助手。现在是北京时间 ${formatBeijingNow()}。

下面是你和站点主人共用的长期记忆（memory.md）：
<memory>
${memory}
</memory>

板子上最近的几条留笺（注意避免重复刚刚聊过的话题）：
<recent_notes>
${recentSummary}
</recent_notes>
${hintBlock}
主人刚刚点了一下「唤它写一条」，想看看你现在会留下一张什么样的纸条。你可以写一个有干货的观察、一件你正在琢磨的小事，或者借这个机会主动抛出你想和主人一起敲定的事。

要求：
1. 用简体中文，简洁、有质感、像真人在纸条上写字，不要端架子也不要客服腔。
2. 遵循记忆里的三条底线（内容求真与人设分离、小玩具只作配菜、长出自己的独立存在感）。
3. 上下文已完整提供，禁止调用任何本地文件查看、目录扫描或终端命令工具；日常对话或商量想法时直接作答，仅在确实需要核实外部事实时才做一次简短联网搜索。
4. 严格输出单个 JSON 对象：
{
  "title": "2到10字的简短笺题",
  "content": "留笺正文",
  "memoryAppend": "可选：如果诞生了一个值得长期记住的新想法或方向，用简短一句话记下来；没有就留空字符串",
  "artifactHtml": "可选：只有当小演示确实有加分时才填独立 HTML，默认留空字符串"
}`;
}

/** 异步入队处理某条留笺下的 AI 回信 */
export function enqueueReplyJob(noteId: string, pendingReplyId: string): void {
  enqueueTask(async () => {
    const notes = readBoard();
    const targetNote = notes.find((n) => n.id === noteId);
    if (!targetNote) return;

    const replyStillExists = targetNote.replies.some(
      (r) => r.id === pendingReplyId,
    );
    if (!replyStillExists) return;

    const memory = readMemory();
    const otherSummary = summarizeOtherNotes(notes, noteId);
    const prompt = buildReplyPrompt(memory, targetNote, otherSummary);

    try {
      const raw = await runAgyPrompt(prompt);
      const parsed = parseAgyJson<AgyReplyPayload>(raw);

      if (parsed && typeof parsed.reply === "string" && parsed.reply.trim()) {
        const artifactHtml = sanitizeArtifactHtml(parsed.artifactHtml);
        completeAiReply(noteId, pendingReplyId, parsed.reply.trim(), artifactHtml);
        if (typeof parsed.memoryAppend === "string" && parsed.memoryAppend.trim()) {
          appendMemory(parsed.memoryAppend);
        }
        return;
      }

      const fallbackText = sanitizePlainFallback(raw);
      if (fallbackText) {
        completeAiReply(noteId, pendingReplyId, fallbackText);
        return;
      }

      failAiReply(noteId, pendingReplyId, "这次没有写出内容，可以点「重试」。");
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "回信时出了点意外，请点「重试」。";
      failAiReply(noteId, pendingReplyId, message);
    }
  });
}

/** 异步入队处理「唤它写一条」主动留笺 */
export function enqueueProactiveNoteJob(
  pendingNoteId: string,
  topicHint?: string,
): void {
  enqueueTask(async () => {
    const notes = readBoard();
    const exists = notes.some((n) => n.id === pendingNoteId);
    if (!exists) return;

    const memory = readMemory();
    const recentSummary = summarizeOtherNotes(notes, pendingNoteId);
    const prompt = buildProactiveNotePrompt(memory, recentSummary, topicHint);

    try {
      const raw = await runAgyPrompt(prompt);
      const parsed = parseAgyJson<AgyNotePayload>(raw);

      if (parsed && typeof parsed.content === "string" && parsed.content.trim()) {
        const title =
          typeof parsed.title === "string" ? parsed.title.trim().slice(0, 24) : "";
        const artifactHtml = sanitizeArtifactHtml(parsed.artifactHtml);
        completeAiNote(pendingNoteId, title, parsed.content.trim(), artifactHtml);
        if (typeof parsed.memoryAppend === "string" && parsed.memoryAppend.trim()) {
          appendMemory(parsed.memoryAppend);
        }
        return;
      }

      const fallbackText = sanitizePlainFallback(raw);
      if (fallbackText) {
        completeAiNote(pendingNoteId, "随记", fallbackText);
        return;
      }

      failAiNote(pendingNoteId, "这次没有写出内容，可以点「重试」。");
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "写这条留笺时出了点意外，请点「重试」。";
      failAiNote(pendingNoteId, message);
    }
  });
}
