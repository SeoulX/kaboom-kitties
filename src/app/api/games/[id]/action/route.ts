import { NextResponse } from "next/server";
import { requireUserId, errorResponse, readJson } from "@/lib/server/http";
import { applyPlayerAction } from "@/lib/server/game-store";
import { ActionSchema, toGameAction } from "@/lib/server/action-schema";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const action = ActionSchema.parse(await readJson(req));
    const { version, state } = await applyPlayerAction(id, userId, toGameAction(action));
    return NextResponse.json({ ok: true, version, state });
  } catch (e) {
    return errorResponse(e);
  }
}
