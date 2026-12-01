import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ensureAgentDataDir } from "@/lib/notes/store";

interface StoredCredential {
  email: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

const KEY_LEN = 64;
let writeSeq = 0;

function getCredentialPath(): string {
  return path.join(ensureAgentDataDir(), "auth-credential.json");
}

function readStoredCredential(): StoredCredential | null {
  const filePath = getCredentialPath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    return null;
  }

  try {
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoredCredential>;
    if (
      typeof parsed.email === "string" &&
      typeof parsed.salt === "string" &&
      typeof parsed.hash === "string" &&
      parsed.salt.length >= 32 &&
      parsed.hash.length === KEY_LEN * 2
    ) {
      return {
        email: parsed.email.trim().toLowerCase(),
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: parsed.updatedAt || "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasLocalCredential(email: string): boolean {
  const cred = readStoredCredential();
  return Boolean(cred && cred.email === email.trim().toLowerCase());
}

export function verifyLocalPassword(email: string, password: string): boolean {
  const cred = readStoredCredential();
  if (!cred || cred.email !== email.trim().toLowerCase()) {
    return false;
  }

  try {
    const saltBuf = Buffer.from(cred.salt, "hex");
    const expectedBuf = Buffer.from(cred.hash, "hex");
    if (expectedBuf.length !== KEY_LEN) return false;

    const derived = scryptSync(password, saltBuf, KEY_LEN);
    return timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export function saveLocalPassword(email: string, password: string): void {
  const dir = ensureAgentDataDir();
  const filePath = path.join(dir, "auth-credential.json");
  const salt = randomBytes(32);
  const derived = scryptSync(password, salt, KEY_LEN);

  const payload: StoredCredential = {
    email: email.trim().toLowerCase(),
    salt: salt.toString("hex"),
    hash: derived.toString("hex"),
    updatedAt: new Date().toISOString(),
  };

  writeSeq = (writeSeq + 1) % 100_000;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${writeSeq}.tmp`;
  fs.writeFileSync(
    /*turbopackIgnore: true*/ tmpPath,
    `${JSON.stringify(payload, null, 2)}\n`,
    { encoding: "utf8", mode: 0o600 },
  );
  fs.renameSync(/*turbopackIgnore: true*/ tmpPath, filePath);
}
