import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ensureAgentDataDir } from "@/lib/notes/store";
import type { TodoItem, TodoStoreData } from "./types";

const MAX_TITLE_CHARS = 240;
const MAX_NOTE_CHARS = 1000;
const MAX_URL_CHARS = 2000;

let writeSeq = 0;

function getTodosPath(): string {
  return path.join(ensureAgentDataDir(), "todos.json");
}

function writeFileAtomic(filePath: string, content: string): void {
  ensureAgentDataDir();
  writeSeq = (writeSeq + 1) % 100_000;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${writeSeq}.tmp`;
  fs.writeFileSync(/*turbopackIgnore: true*/ tmpPath, content, "utf8");
  fs.renameSync(/*turbopackIgnore: true*/ tmpPath, filePath);
}

function sanitizeUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().slice(0, MAX_URL_CHARS);
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  ) {
    return trimmed;
  }
  return undefined;
}

function sortTodos(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

function writeTodos(todos: TodoItem[]): void {
  const payload: TodoStoreData = { todos: sortTodos(todos) };
  writeFileAtomic(getTodosPath(), `${JSON.stringify(payload, null, 2)}\n`);
}

export function readTodos(): TodoItem[] {
  const filePath = getTodosPath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    writeTodos([]);
    return [];
  }
  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<TodoStoreData>;
    if (!Array.isArray(parsed.todos)) return [];
    return sortTodos(parsed.todos);
  } catch {
    return [];
  }
}

export function createTodo(input: {
  title: string;
  note?: string;
  url?: string;
  linkLabel?: string;
}): TodoItem | null {
  const title = input.title.trim().slice(0, MAX_TITLE_CHARS);
  if (!title) return null;

  const note = input.note?.trim().slice(0, MAX_NOTE_CHARS) || undefined;
  const url = sanitizeUrl(input.url);
  const linkLabel = input.linkLabel?.trim().slice(0, 40) || undefined;

  const todo: TodoItem = {
    id: randomUUID(),
    title,
    note,
    url,
    linkLabel: url ? linkLabel : undefined,
    done: false,
    createdAt: new Date().toISOString(),
  };

  const todos = readTodos();
  writeTodos([todo, ...todos]);
  return todo;
}

export function updateTodo(
  id: string,
  patch: {
    title?: string;
    note?: string | null;
    url?: string | null;
    linkLabel?: string | null;
    done?: boolean;
  },
): TodoItem | null {
  const todos = readTodos();
  const idx = todos.findIndex((t) => t.id === id);
  if (idx === -1) return null;

  const current = todos[idx];
  const nextTitle =
    typeof patch.title === "string"
      ? patch.title.trim().slice(0, MAX_TITLE_CHARS) || current.title
      : current.title;

  const nextNote =
    patch.note === null
      ? undefined
      : typeof patch.note === "string"
        ? patch.note.trim().slice(0, MAX_NOTE_CHARS) || undefined
        : current.note;

  const nextUrl =
    patch.url === null
      ? undefined
      : typeof patch.url === "string"
        ? sanitizeUrl(patch.url)
        : current.url;

  const nextLinkLabel = !nextUrl
    ? undefined
    : patch.linkLabel === null
      ? undefined
      : typeof patch.linkLabel === "string"
        ? patch.linkLabel.trim().slice(0, 40) || undefined
        : current.linkLabel;

  const nextDone = typeof patch.done === "boolean" ? patch.done : current.done;
  const nextCompletedAt =
    nextDone === current.done
      ? current.completedAt
      : nextDone
        ? new Date().toISOString()
        : undefined;

  const updated: TodoItem = {
    ...current,
    title: nextTitle,
    note: nextNote,
    url: nextUrl,
    linkLabel: nextLinkLabel,
    done: nextDone,
    completedAt: nextCompletedAt,
  };

  const nextList = [...todos];
  nextList[idx] = updated;
  writeTodos(nextList);
  return updated;
}

export function deleteTodo(id: string): boolean {
  const todos = readTodos();
  const next = todos.filter((t) => t.id !== id);
  if (next.length === todos.length) return false;
  writeTodos(next);
  return true;
}
