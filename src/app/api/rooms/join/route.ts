import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserId, errorResponse, readJson } from "@/lib/server/http";
import { joinRoom } from "@/lib/server/room-store";

const Body = z.object({ code: z.string().min(4).max(12) });

export async function POST(req: Request) {
  try {
    const userId = await requireUserId();
    const { code } = Body.parse(await readJson(req));
    const { roomId } = await joinRoom(userId, code);
    return NextResponse.json({ roomId });
  } catch (e) {
    return errorResponse(e);
  }
}
