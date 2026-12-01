export const SESSION_COOKIE = "amoter_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 天

export function getAllowedEmail(): string {
  return process.env.PRIVATE_EMAIL?.trim().toLowerCase() ?? "";
}

function getSecretKeyString(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "amoter-local-fallback-secret"
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(getSecretKeyString()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function createSessionToken(email: string): Promise<string> {
  const payload = JSON.stringify({
    email: email.trim().toLowerCase(),
    exp: Date.now() + SESSION_MAX_AGE_SEC * 1000,
  });
  const payloadB64 = toBase64Url(new TextEncoder().encode(payload));
  const key = await getHmacKey();
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadB64)
  );
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<boolean> {
  if (!token) return false;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;

  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);

  try {
    const key = await getHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      new TextEncoder().encode(payloadB64)
    );
    if (!valid) return false;

    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const data = JSON.parse(payloadJson) as { email?: string; exp?: number };
    if (!data.exp || Date.now() > data.exp) return false;

    const allowed = getAllowedEmail();
    if (allowed && data.email?.toLowerCase() !== allowed) return false;
    return Boolean(data.email);
  } catch {
    return false;
  }
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE_SEC,
  secure: process.env.NODE_ENV === "production",
};

export function getSessionCookieOptions() {
  return {
    ...SESSION_COOKIE_OPTIONS,
    expires: new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000),
  };
}

/**
 * 校验 AGY 自动化同步接口所携带的专属密钥（AI_MEMORY_TOKEN）。
 * 纯 Web API 实现，兼容 proxy.ts 与 Node Route Handler。
 */
export function verifyApiMemoryToken(req: Request): boolean {
  const configured = (process.env.AI_MEMORY_TOKEN || "").trim();
  if (!configured || configured.length < 16) return false;

  const authHeader = req.headers.get("authorization") || "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const customHeader = (req.headers.get("x-amoter-token") || "").trim();
  const provided = bearer || customHeader;
  if (!provided) return false;

  const enc = new TextEncoder();
  const a = enc.encode(provided);
  const b = enc.encode(configured);
  if (a.length !== b.length) return false;

  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}
