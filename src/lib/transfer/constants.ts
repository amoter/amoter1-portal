export const TRANSFER_BUCKET = "image-transfers";
export const TRANSFER_MAX_BYTES = 10 * 1024 * 1024;
export const TRANSFER_TTL_HOURS = 24;
export const TRANSFER_SIGNED_URL_TTL_SECONDS = 60 * 60;
export const TRANSFER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type TransferMimeType = (typeof TRANSFER_MIME_TYPES)[number];

export function isTransferMimeType(value: unknown): value is TransferMimeType {
  return typeof value === "string" && (TRANSFER_MIME_TYPES as readonly string[]).includes(value);
}

export function transferExpiresAt(from = new Date()) {
  return new Date(from.getTime() + TRANSFER_TTL_HOURS * 60 * 60 * 1000).toISOString();
}
