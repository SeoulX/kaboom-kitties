// Shared helpers for route handlers: auth gate + error mapping.
import { NextResponse } from "next/server";
import { getUserId } from "@/lib/supabase/server";
import { NotFoundError, ForbiddenError, RuleRejectedError, ConcurrencyError } from "./game-store";

export class HttpError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export async function requireUserId(): Promise<string> {
  const id = await getUserId();
  if (!id) throw new HttpError(401, "NOT_AUTHENTICATED");
  return id;
}

export function errorResponse(e: unknown): NextResponse {
  if (e instanceof HttpError) return NextResponse.json({ error: e.code }, { status: e.status });
  if (e instanceof ForbiddenError) return NextResponse.json({ error: e.message || "FORBIDDEN" }, { status: 403 });
  if (e instanceof NotFoundError) return NextResponse.json({ error: e.message || "NOT_FOUND" }, { status: 404 });
  if (e instanceof RuleRejectedError) return NextResponse.json({ error: e.message || "REJECTED" }, { status: 409 });
  if (e instanceof ConcurrencyError) return NextResponse.json({ error: "CONFLICT_RETRY" }, { status: 409 });
  console.error("[api] unhandled error:", e);
  return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}
