import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import {
  checkSameOrigin,
  createSession,
  hashPassword,
  isSignupEnabled,
  isValidEmail,
  normalizeEmail,
  normalizeName,
  setSessionCookie,
  toPublicUser,
  validatePassword,
  verifyInviteCode,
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
  const limit = rateLimit(`register:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: true, msg: "too many sign-up attempts, please try again later" },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  if (!isSignupEnabled()) {
    return json(
      { error: true, msg: "registration is disabled on this server" },
      403,
    );
  }

  let body: {
    email?: unknown;
    password?: unknown;
    name?: unknown;
    inviteCode?: unknown;
  };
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
  const name = normalizeName(body?.name);

  if (!isValidEmail(email)) {
    return json({ error: true, msg: "invalid email address" }, 400);
  }
  const passwordError = validatePassword(password);
  if (passwordError) {
    return json({ error: true, msg: passwordError }, 400);
  }
  if (!verifyInviteCode(body?.inviteCode)) {
    return json({ error: true, msg: "invalid invite code" }, 403);
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return json({ error: true, msg: "email is already registered" }, 409);
    }

    const passwordHash = await hashPassword(password as string);
    const userCount = await prisma.user.count();

    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        // The first account created on a fresh database is the owner/admin.
        role: userCount === 0 ? "ADMIN" : "USER",
      },
      select: { id: true, email: true, name: true, role: true },
    });

    const { token, expiresAt } = await createSession(user.id);
    const res = json({ user: toPublicUser(user) }, 201);
    setSessionCookie(req, res, token, expiresAt);
    return res;
  } catch (e: unknown) {
    const code = (e as { code?: string })?.code;
    if (code === "P2002") {
      return json({ error: true, msg: "email is already registered" }, 409);
    }
    console.error("[Auth] register failed", code ?? (e as Error)?.name);
    return json({ error: true, msg: "unable to create account" }, 500);
  }
}
