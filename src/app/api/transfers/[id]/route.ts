import { NextResponse } from "next/server";
import { apiError, readJson, requireApiContext } from "@/lib/timeline/http";
import {
  TransferError,
  deleteTransfer,
  finalizeTransfer,
  listTransfers,
} from "@/lib/transfer/server";
import { finalizeTransferSchema, transferIdSchema } from "@/lib/transfer/schema";

export const dynamic = "force-dynamic";

function transferError(error: unknown) {
  if (error instanceof TransferError)
    return NextResponse.json({ error: error.message }, { status: error.status });
  return apiError(error);
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!transferIdSchema.safeParse(id).success) throw new TransferError("传输记录不存在。", 404);
    const context = await requireApiContext();
    const transfer = (await listTransfers(context)).find((item) => item.id === id);
    if (!transfer) throw new TransferError("传输记录不存在或已过期。", 404);
    return NextResponse.json(transfer, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return transferError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!transferIdSchema.safeParse(id).success) throw new TransferError("传输记录不存在。", 404);
    const context = await requireApiContext();
    if (!finalizeTransferSchema.safeParse(await readJson(request)).success) {
      throw new TransferError("请求操作无效。", 400);
    }
    await finalizeTransfer(context, id);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return transferError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!transferIdSchema.safeParse(id).success) throw new TransferError("传输记录不存在。", 404);
    const context = await requireApiContext();
    await deleteTransfer(context, id);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return transferError(error);
  }
}
