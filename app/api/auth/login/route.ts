import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import {
  checkSameOrigin,
  createSession,
  normalizeEmail,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
} from "@/app/lib/auth";
import { getClientIp, rateLimit } from "../../rate-limit";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 16 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  const csrf = checkSameOrigin(req);
  if (csrf) return csrf;

  const ip = getClientIp(req);
  const ipLimit = rateLimit(`login-ip:${ip}`, 30, 10 * 60 * 1000);
  if (!ipLimit.ok) {
    return NextResponse.json(
      { error: true, msg: "too many login attempts, please wait" },
      {
        status: 429,
        headers: {
          "Retry-After": String(ipLimit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return json({ error: true, msg: "request body too large" }, 413);
    }
    body = JSON.parse(raw);
  } catch {
    return json({ error: true, msg: "invalid request body" }, 400);
  }

  const email = normalizeEmail(body?.email);
  const password = body?.password;

  if (!email || typeof password !== "string" || password.length === 0) {
    return json({ error: true, msg: "email and password are required" }, 400);
  }

  // Per-account + IP throttle to slow down password guessing.
  const accountLimit = rateLimit(
    `login:${ip}:${email}`,
    8,
    10 * 60 * 1000,
  );
  if (!accountLimit.ok) {
    return NextResponse.json(
      { error: true, msg: "too many login attempts, please wait" },
      {
        status: 429,
        headers: {
          "Retry-After": String(accountLimit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        passwordHash: true,
      },
    });

    const ok = await verifyPassword(password, user?.passwordHash);
    if (!user || !ok) {
      return json({ error: true, msg: "invalid email or password" }, 401);
    }

    const { token, expiresAt } = await createSession(user.id);
    const res = json({ user: toPublicUser(user) });
    setSessionCookie(req, res, token, expiresAt);
    return res;
  } catch (e: unknown) {
    console.error("[Auth] login failed", (e as Error)?.name);
    return json({ error: true, msg: "unable to log in right now" }, 500);
  }
}
