import { z } from "zod";
import { TRANSFER_MAX_BYTES, TRANSFER_MIME_TYPES } from "./constants";

export const createTransferSchema = z.object({
  fileName: z.string().min(1).max(240),
  mimeType: z.enum(TRANSFER_MIME_TYPES),
  byteSize: z.number().int().min(1).max(TRANSFER_MAX_BYTES),
});

export const transferIdSchema = z.uuid();

export const finalizeTransferSchema = z.object({
  action: z.literal("finalize"),
});
