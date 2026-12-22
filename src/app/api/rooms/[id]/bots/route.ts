import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserId, errorResponse, readJson } from "@/lib/server/http";
import { addBot, removeBot } from "@/lib/server/room-store";

const AddBody = z.object({
  difficulty: z.enum(["EASY", "NORMAL", "HARD"]).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const { difficulty } = AddBody.parse(await readJson(req));
    await addBot(userId, id, difficulty ?? "NORMAL");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const botId = new URL(req.url).searchParams.get("botId");
    if (!botId) return NextResponse.json({ error: "MISSING_BOT_ID" }, { status: 400 });
    await removeBot(userId, id, botId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
