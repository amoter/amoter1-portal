import { NextResponse } from "next/server";
import { apiError, readJson, requireApiContext } from "@/lib/timeline/http";
import { TransferError, createTransfer, listTransfers } from "@/lib/transfer/server";
import { createTransferSchema } from "@/lib/transfer/schema";

export const dynamic = "force-dynamic";

function transferError(error: unknown) {
  if (error instanceof TransferError)
    return NextResponse.json({ error: error.message }, { status: error.status });
  return apiError(error);
}

export async function GET() {
  try {
    const context = await requireApiContext();
    return NextResponse.json(
      { transfers: await listTransfers(context) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return transferError(error);
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireApiContext();
    const parsed = createTransferSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw new TransferError("图片信息无效，请重新选择。", 400);
    }
    const transfer = await createTransfer(context, parsed.data);
    return NextResponse.json(transfer, {
      status: 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return transferError(error);
  }
}
