import { NextRequest, NextResponse } from "next/server";
import { isValidAccessCode } from "../../auth";
import { getClientIp, rateLimit } from "../../rate-limit";

/**
 * Lets the login screen check the access password before entering the chat.
 * Rate-limited to slow down guessing. Never logs the submitted code.
 */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = rateLimit(`verify:${ip}`, 10, 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: true, msg: "too many attempts, please wait and try again" },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let code = "";
  try {
    const body = await req.json();
    code = typeof body?.code === "string" ? body.code : "";
  } catch {
    return NextResponse.json(
      { error: true, msg: "invalid request body" },
      { status: 400 },
    );
  }

  if (!isValidAccessCode(code)) {
    return NextResponse.json(
      { error: true, msg: "wrong access code" },
      { status: 401 },
    );
  }

  return NextResponse.json({ ok: true });
}

export const runtime = "edge";
