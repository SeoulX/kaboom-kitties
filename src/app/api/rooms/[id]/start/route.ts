import { NextResponse } from "next/server";
import { requireUserId, errorResponse } from "@/lib/server/http";
import { startGame } from "@/lib/server/game-store";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const gameId = await startGame(id, userId);
    return NextResponse.json({ gameId });
  } catch (e) {
    return errorResponse(e);
  }
}
