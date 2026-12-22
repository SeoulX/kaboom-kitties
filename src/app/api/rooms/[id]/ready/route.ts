import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserId, errorResponse, readJson } from "@/lib/server/http";
import { setReady } from "@/lib/server/room-store";

const Body = z.object({ ready: z.boolean() });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const { ready } = Body.parse(await readJson(req));
    await setReady(userId, id, ready);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
