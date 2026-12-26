import { NextRequest, NextResponse } from "next/server";
import {
  checkSameOrigin,
  clearSessionCookie,
  destroySession,
} from "@/app/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const csrf = checkSameOrigin(req);
  if (csrf) return csrf;

  try {
    await destroySession(req);
  } catch (e) {
    console.error("[Auth] logout failed", (e as Error)?.name);
  }

  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  clearSessionCookie(req, res);
  return res;
}
