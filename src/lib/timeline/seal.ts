import crypto from "node:crypto";
import { cookies } from "next/headers";
import { canAccessModule } from "@/lib/seal/vault";

export const TIMELINE_SEAL_COOKIE = "amoter_timeline_seal";

const SEAL_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_WINDOW_MS = 60 * 1000;

interface FailRecord {
  count: number;
  lockedUntil: number;
}

const failStore = new Map<string, FailRecord>();

export function getConfiguredSealCode(): string {
  return (process.env.TIMELINE_SEAL_CODE || "").trim();
}

export function verifySealCode(code: string): boolean {
  const configured = getConfiguredSealCode();
  if (!/^\d{6}$/.test(configured) || !/^\d{6}$/.test(code)) {
    return false;
  }
  const a = Buffer.from(code, "utf8");
  const b = Buffer.from(configured, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getClientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = req.headers.get("x-real-ip")?.trim();
  return fwd || real || "local";
}

export function checkSealRateLimit(
  key: string
): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const rec = failStore.get(key);
  if (!rec) return { allowed: true };
  const now = Date.now();
  if (rec.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
    };
  }
  return { allowed: true };
}

export function recordSealFailure(
  key: string
): { locked: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const prev = failStore.get(key);
  const nextCount = prev && prev.lockedUntil <= now && prev.count >= MAX_FAILS
    ? 1
    : (prev?.count || 0) + 1;

  if (nextCount >= MAX_FAILS) {
    failStore.set(key, {
      count: nextCount,
      lockedUntil: now + LOCK_WINDOW_MS,
    });
    return { locked: true, retryAfterSec: Math.ceil(LOCK_WINDOW_MS / 1000) };
  }

  failStore.set(key, { count: nextCount, lockedUntil: 0 });
  return { locked: false };
}

export function clearSealFailures(key: string): void {
  failStore.delete(key);
}

function getSealSecret(): string {
  return (
    (process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "amoter-local-fallback-secret") + ":timeline-seal"
  );
}

export function createSealToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      scope: "timeline-seal",
      exp: Date.now() + SEAL_TTL_MS,
    }),
    "utf8"
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", getSealSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${sig}`;
}

export function verifySealToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  try {
    const expected = crypto
      .createHmac("sha256", getSealSecret())
      .update(payload)
      .digest("base64url");

    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expectedBuf.length) return false;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { scope?: string; exp?: number };

    return (
      data.scope === "timeline-seal" &&
      typeof data.exp === "number" &&
      data.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export const SEAL_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};

export async function isTimelineRequestUnsealed(): Promise<boolean> {
  if (await canAccessModule("timeline")) {
    return true;
  }
  const cookieStore = await cookies();
  return verifySealToken(cookieStore.get(TIMELINE_SEAL_COOKIE)?.value);
}
