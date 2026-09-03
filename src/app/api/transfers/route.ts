import { NextResponse } from "next/server";
import { apiError, readJson, requireApiContext } from "@/lib/timeline/http";
import { TransferError, createTransfer, listTransfers } from "@/lib/transfer/server";

export const dynamic = "force-dynamic";

function transferError(error: unknown) {
  if (error instanceof TransferError) return NextResponse.json({ error: error.message }, { status: error.status });
  return apiError(error);
}

export async function GET() {
  try {
    const context = await requireApiContext();
    return NextResponse.json({ transfers: await listTransfers(context) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return transferError(error);
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireApiContext();
    const body = await readJson(request);
    const transfer = await createTransfer(context, {
      fileName: body.fileName,
      mimeType: body.mimeType,
      byteSize: body.byteSize,
    });
    return NextResponse.json(transfer, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return transferError(error);
  }
}
