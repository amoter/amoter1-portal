import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  TRANSFER_BUCKET,
  TRANSFER_MAX_BYTES,
  TRANSFER_SIGNED_URL_TTL_SECONDS,
  isTransferMimeType,
  transferExpiresAt,
  type TransferMimeType,
} from "./constants";
import type { TransferItem } from "./types";

type TransferContext = { supabase: SupabaseClient; user: User };

type TransferRow = {
  id: string;
  original_name: string;
  mime_type: TransferMimeType;
  byte_size: number;
  storage_path: string;
  status: "pending" | "ready";
  expires_at: string;
  created_at: string;
};

export class TransferError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "TransferError";
    this.status = status;
  }
}

export function normalizeTransferName(value: unknown) {
  if (typeof value !== "string") throw new TransferError("文件名无效。", 400);
  const name = value.replace(/[\\/\u0000-\u001f\u007f]/g, " ").trim();
  if (!name || name.length > 200) throw new TransferError("文件名无效。", 400);
  return name;
}

export function validateTransferMetadata(input: {
  fileName: unknown;
  mimeType: unknown;
  byteSize: unknown;
}) {
  const originalName = normalizeTransferName(input.fileName);
  if (!isTransferMimeType(input.mimeType))
    throw new TransferError("仅支持 JPEG、PNG 或 WebP 图片。", 400);
  if (
    typeof input.byteSize !== "number" ||
    !Number.isInteger(input.byteSize) ||
    input.byteSize < 1 ||
    input.byteSize > TRANSFER_MAX_BYTES
  ) {
    throw new TransferError("单张图片不能超过 10MB。", 400);
  }
  return { originalName, mimeType: input.mimeType, byteSize: input.byteSize };
}

async function purgeExpiredTransfers(context: TransferContext) {
  const { data, error } = await context.supabase
    .from("image_transfers")
    .select("id, storage_path")
    .eq("user_id", context.user.id)
    .lte("expires_at", new Date().toISOString());
  if (error) throw error;
  const rows = (data ?? []) as Array<{ id: string; storage_path: string }>;
  if (!rows.length) return;
  const { error: removeError } = await context.supabase.storage
    .from(TRANSFER_BUCKET)
    .remove(rows.map((row) => row.storage_path));
  if (removeError) throw removeError;
  const { error: deleteError } = await context.supabase
    .from("image_transfers")
    .delete()
    .in(
      "id",
      rows.map((row) => row.id),
    );
  if (deleteError) throw deleteError;
}

export async function listTransfers(context: TransferContext): Promise<TransferItem[]> {
  await purgeExpiredTransfers(context);
  const { data, error } = await context.supabase
    .from("image_transfers")
    .select("id, original_name, mime_type, byte_size, storage_path, status, expires_at, created_at")
    .eq("user_id", context.user.id)
    .eq("status", "ready")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as TransferRow[];
  const paths = rows.map((row) => row.storage_path);
  const { data: signed, error: signedError } = paths.length
    ? await context.supabase.storage
        .from(TRANSFER_BUCKET)
        .createSignedUrls(paths, TRANSFER_SIGNED_URL_TTL_SECONDS)
    : { data: [], error: null };
  if (signedError) throw signedError;
  const urls = new Map(
    (signed ?? [])
      .filter((item) => item.path && item.signedUrl)
      .map((item) => [item.path, item.signedUrl]),
  );
  return rows.map((row) => ({
    id: row.id,
    originalName: row.original_name,
    mimeType: row.mime_type,
    byteSize: row.byte_size,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    downloadUrl: urls.get(row.storage_path) ?? "",
  }));
}

export async function createTransfer(
  context: TransferContext,
  input: { fileName: unknown; mimeType: unknown; byteSize: unknown },
) {
  const metadata = validateTransferMetadata(input);
  const id = crypto.randomUUID();
  const storagePath = `${context.user.id}/${id}/source`;
  const { data, error } = await context.supabase
    .from("image_transfers")
    .insert({
      id,
      user_id: context.user.id,
      original_name: metadata.originalName,
      mime_type: metadata.mimeType,
      byte_size: metadata.byteSize,
      storage_path: storagePath,
      expires_at: transferExpiresAt(),
    })
    .select("id, storage_path, expires_at")
    .single();
  if (error) throw error;
  return {
    id: data.id as string,
    storagePath: data.storage_path as string,
    expiresAt: data.expires_at as string,
  };
}

function hasSignature(bytes: Uint8Array, mimeType: TransferMimeType) {
  if (mimeType === "image/jpeg")
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === "image/png")
    return (
      bytes.length >= 8 &&
      bytes
        .slice(0, 8)
        .every((value, index) => value === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index])
    );
  return (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
  );
}

export async function finalizeTransfer(context: TransferContext, id: string) {
  const { data, error } = await context.supabase
    .from("image_transfers")
    .select("id, mime_type, byte_size, storage_path, status, expires_at")
    .eq("id", id)
    .eq("user_id", context.user.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new TransferError("传输记录不存在。", 404);
  if (data.status === "ready") return;
  if (new Date(data.expires_at).getTime() <= Date.now())
    throw new TransferError("这条传输已过期，请重新上传。", 410);
  const { data: file, error: downloadError } = await context.supabase.storage
    .from(TRANSFER_BUCKET)
    .download(data.storage_path);
  if (downloadError || !file) throw new TransferError("图片上传未完成，请重试。", 400);
  if (file.size !== data.byte_size || file.size > TRANSFER_MAX_BYTES)
    throw new TransferError("上传文件大小校验失败。", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasSignature(bytes, data.mime_type as TransferMimeType))
    throw new TransferError("文件内容不是有效的图片。", 400);
  const { error: updateError } = await context.supabase
    .from("image_transfers")
    .update({ status: "ready" })
    .eq("id", id)
    .eq("user_id", context.user.id);
  if (updateError) throw updateError;
}

export async function deleteTransfer(context: TransferContext, id: string) {
  const { data, error } = await context.supabase
    .from("image_transfers")
    .select("storage_path")
    .eq("id", id)
    .eq("user_id", context.user.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new TransferError("传输记录不存在。", 404);
  const { error: removeError } = await context.supabase.storage
    .from(TRANSFER_BUCKET)
    .remove([data.storage_path]);
  if (removeError) throw removeError;
  const { error: deleteError } = await context.supabase
    .from("image_transfers")
    .delete()
    .eq("id", id)
    .eq("user_id", context.user.id);
  if (deleteError) throw deleteError;
}
