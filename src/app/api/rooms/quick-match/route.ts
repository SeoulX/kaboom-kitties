import { NextResponse } from "next/server";
import { requireUserId, errorResponse } from "@/lib/server/http";
import { quickMatch } from "@/lib/server/room-store";

export async function POST() {
  try {
    const userId = await requireUserId();
    const { roomId, created } = await quickMatch(userId);
    return NextResponse.json({ roomId, created });
  } catch (e) {
    return errorResponse(e);
  }
}
