import { describe, expect, it } from "vitest";
import { TRANSFER_MAX_BYTES } from "./constants";
import { createTransferSchema, finalizeTransferSchema, transferIdSchema } from "./schema";

describe("transfer request schemas", () => {
  it("accepts a supported image up to 10 MB", () => {
    expect(
      createTransferSchema.safeParse({
        fileName: "photo.png",
        mimeType: "image/png",
        byteSize: TRANSFER_MAX_BYTES,
      }).success,
    ).toBe(true);
  });

  it("rejects oversized or unsupported files", () => {
    expect(
      createTransferSchema.safeParse({
        fileName: "photo.gif",
        mimeType: "image/gif",
        byteSize: TRANSFER_MAX_BYTES + 1,
      }).success,
    ).toBe(false);
  });

  it("only accepts the finalize action and UUID identifiers", () => {
    expect(finalizeTransferSchema.safeParse({ action: "finalize" }).success).toBe(true);
    expect(finalizeTransferSchema.safeParse({ action: "delete" }).success).toBe(false);
    expect(transferIdSchema.safeParse("967bf4da-953d-4dae-8d39-7f486a101356").success).toBe(true);
    expect(transferIdSchema.safeParse("not-an-id").success).toBe(false);
  });
});
