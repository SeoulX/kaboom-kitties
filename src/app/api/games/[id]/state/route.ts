import { NextResponse } from "next/server";
import { requireUserId, errorResponse } from "@/lib/server/http";
import { getSanitizedState } from "@/lib/server/game-store";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const state = await getSanitizedState(id, userId);
    return NextResponse.json(state);
  } catch (e) {
    return errorResponse(e);
  }
}
