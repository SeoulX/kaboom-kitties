import { NextResponse } from "next/server";
import { requireUserId, errorResponse } from "@/lib/server/http";
import { leaveRoom } from "@/lib/server/room-store";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    await leaveRoom(userId, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
