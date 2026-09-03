import { NextResponse } from "next/server";
import { apiError, readJson, requireApiContext } from "@/lib/timeline/http";
import { TransferError, deleteTransfer, finalizeTransfer, listTransfers } from "@/lib/transfer/server";

export const dynamic = "force-dynamic";

function transferError(error: unknown) {
  if (error instanceof TransferError) return NextResponse.json({ error: error.message }, { status: error.status });
  return apiError(error);
}

function validId(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!validId(id)) throw new TransferError("传输记录不存在。", 404);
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
    if (!validId(id)) throw new TransferError("传输记录不存在。", 404);
    const context = await requireApiContext();
    const body = await readJson(request);
    if (body.action !== "finalize") throw new TransferError("请求操作无效。", 400);
    await finalizeTransfer(context, id);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return transferError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!validId(id)) throw new TransferError("传输记录不存在。", 404);
    const context = await requireApiContext();
    await deleteTransfer(context, id);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return transferError(error);
  }
}
