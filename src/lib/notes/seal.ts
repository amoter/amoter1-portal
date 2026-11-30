import crypto from "node:crypto";
import { cookies } from "next/headers";
import { canAccessModule } from "@/lib/seal/vault";

export {
  SEAL_COOKIE_OPTIONS,
  checkSealRateLimit,
  clearSealFailures,
  getClientKey,
  getConfiguredSealCode,
  recordSealFailure,
  verifySealCode,
} from "@/lib/timeline/seal";

export const NOTES_SEAL_COOKIE = "amoter_notes_seal";

const SEAL_TTL_MS = 2 * 60 * 60 * 1000;

function getNotesSealSecret(): string {
  return (
    (process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "amoter-local-fallback-secret") + ":notes-seal"
  );
}

export function createNotesSealToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      scope: "notes-seal",
      exp: Date.now() + SEAL_TTL_MS,
    }),
    "utf8",
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", getNotesSealSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${sig}`;
}

export function verifyNotesSealToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  try {
    const expected = crypto
      .createHmac("sha256", getNotesSealSecret())
      .update(payload)
      .digest("base64url");

    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expectedBuf.length) return false;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { scope?: string; exp?: number };

    return (
      data.scope === "notes-seal" &&
      typeof data.exp === "number" &&
      data.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export async function isNotesRequestUnsealed(): Promise<boolean> {
  if (await canAccessModule("notes")) {
    return true;
  }
  const cookieStore = await cookies();
  return verifyNotesSealToken(cookieStore.get(NOTES_SEAL_COOKIE)?.value);
}
