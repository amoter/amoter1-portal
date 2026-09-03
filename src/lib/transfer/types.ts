import type { TransferMimeType } from "./constants";

export type TransferItem = {
  id: string;
  originalName: string;
  mimeType: TransferMimeType;
  byteSize: number;
  createdAt: string;
  expiresAt: string;
  downloadUrl: string;
};
