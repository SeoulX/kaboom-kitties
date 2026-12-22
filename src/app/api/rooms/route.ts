import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserId, errorResponse, readJson } from "@/lib/server/http";
import { createRoom } from "@/lib/server/room-store";

const Body = z.object({
  isPublic: z.boolean().optional(),
  maxPlayers: z.number().int().min(2).max(5).optional(),
});

export async function POST(req: Request) {
  try {
    const userId = await requireUserId();
    const body = Body.parse(await readJson(req));
    const { roomId, code } = await createRoom(userId, body);
    return NextResponse.json({ roomId, code });
  } catch (e) {
    return errorResponse(e);
  }
}
