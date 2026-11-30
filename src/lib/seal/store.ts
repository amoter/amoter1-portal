import fs from "node:fs";
import path from "node:path";
import { ensureAgentDataDir } from "@/lib/notes/store";
import {
  DEFAULT_SEAL_STATE,
  SITE_MODULE_KEYS,
  type SealStateMap,
  type SiteModuleKey,
} from "./modules";

let writeSeq = 0;

function getSealStatePath(): string {
  return path.join(ensureAgentDataDir(), "seal-state.json");
}

function writeFileAtomic(filePath: string, content: string): void {
  ensureAgentDataDir();
  writeSeq = (writeSeq + 1) % 100_000;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${writeSeq}.tmp`;
  fs.writeFileSync(/*turbopackIgnore: true*/ tmpPath, content, "utf8");
  fs.renameSync(/*turbopackIgnore: true*/ tmpPath, filePath);
}

function normalizeSealState(raw: unknown): SealStateMap {
  const next: SealStateMap = { ...DEFAULT_SEAL_STATE };
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const key of SITE_MODULE_KEYS) {
      if (typeof obj[key] === "boolean") {
        next[key] = obj[key];
      }
    }
  }
  return next;
}

export function readSealState(): SealStateMap {
  const filePath = getSealStatePath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    writeFileAtomic(filePath, `${JSON.stringify(DEFAULT_SEAL_STATE, null, 2)}\n`);
    return { ...DEFAULT_SEAL_STATE };
  }

  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return normalizeSealState(parsed);
  } catch {
    return { ...DEFAULT_SEAL_STATE };
  }
}

export function writeSealState(next: SealStateMap): SealStateMap {
  const normalized = normalizeSealState(next);
  writeFileAtomic(
    getSealStatePath(),
    `${JSON.stringify(normalized, null, 2)}\n`,
  );
  return normalized;
}

export function setModuleSealed(
  key: SiteModuleKey,
  sealed: boolean,
): SealStateMap {
  const current = readSealState();
  return writeSealState({
    ...current,
    [key]: sealed,
  });
}

export function setAllModulesSealed(sealed: boolean): SealStateMap {
  const next = { ...DEFAULT_SEAL_STATE };
  for (const key of SITE_MODULE_KEYS) {
    next[key] = sealed;
  }
  return writeSealState(next);
}

export function isModuleSealed(key: SiteModuleKey): boolean {
  return readSealState()[key];
}
