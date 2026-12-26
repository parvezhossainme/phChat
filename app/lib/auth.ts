import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "phchat_session";

const BCRYPT_ROUNDS = 12;
const MAX_SESSIONS_PER_USER = 10;
const LAST_SEEN_UPDATE_MS = 5 * 60 * 1000;

// Valid bcrypt hash used to keep login timing similar when the email is unknown.
const DUMMY_PASSWORD_HASH =
  "$2b$12$5xWhkDmu4GMTZILo1yDMkO/RDbo9bXetqPrAAGehkOK6ABk..9oae";

export type UserRole = "USER" | "ADMIN";

export type PublicUser = {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
};

export function toPublicUser(user: {
  id: string;
  email: string;
  name: string | null;
  role: string;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role === "ADMIN" ? "ADMIN" : "USER",
  };
}

export function normalizeEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isValidEmail(email: string): boolean {
  return (
    email.length > 3 &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

export function validatePassword(password: unknown): string | null {
  if (typeof password !== "string") return "password is required";
  if (password.length < 10) return "password must be at least 10 characters";
  if (password.length > 200) return "password is too long";
  return null;
}

export function normalizeName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const trimmed = name.trim().slice(0, 80);
  return trimmed.length > 0 ? trimmed : null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string | null | undefined,
): Promise<boolean> {
  // Always run a bcrypt comparison so unknown emails take similar time.
  return bcrypt.compare(password, passwordHash || DUMMY_PASSWORD_HASH);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function getSessionTtlMs(): number {
  const days = Number(process.env.SESSION_TTL_DAYS);
  const safeDays =
    Number.isFinite(days) && days > 0 ? Math.min(days, 365) : 30;
  return safeDays * 24 * 60 * 60 * 1000;
}

export async function createSession(
  userId: string,
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + getSessionTtlMs());

  // Opportunistic cleanup of this user's expired sessions.
  await prisma.authSession.deleteMany({
    where: { userId, expiresAt: { lt: now } },
  });

  await prisma.authSession.create({
    data: { tokenHash, userId, expiresAt },
  });

  // Cap active sessions per user (oldest are removed first).
  const active = await prisma.authSession.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (active.length > MAX_SESSIONS_PER_USER) {
    const staleIds = active.slice(MAX_SESSIONS_PER_USER).map((s) => s.id);
    await prisma.authSession.deleteMany({ where: { id: { in: staleIds } } });
  }

  return { token, expiresAt };
}

function isHttpsRequest(req: NextRequest): boolean {
  return (
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https"
  );
}

export function setSessionCookie(
  req: NextRequest,
  res: NextResponse,
  token: string,
  expiresAt: Date,
) {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(req: NextRequest, res: NextResponse) {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
    maxAge: 0,
  });
}

export function getSessionToken(req: NextRequest): string | null {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  return token && token.length >= 20 ? token : null;
}

export async function getSessionUser(
  req: NextRequest,
): Promise<PublicUser | null> {
  const token = getSessionToken(req);
  if (!token) return null;

  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: { id: true, email: true, name: true, role: true },
      },
    },
  });

  if (!session) return null;

  const now = new Date();
  if (session.expiresAt <= now) {
    await prisma.authSession
      .deleteMany({ where: { id: session.id } })
      .catch(() => {});
    return null;
  }

  if (now.getTime() - session.lastSeenAt.getTime() > LAST_SEEN_UPDATE_MS) {
    prisma.authSession
      .update({ where: { id: session.id }, data: { lastSeenAt: now } })
      .catch(() => {});
  }

  return toPublicUser(session.user);
}

export async function destroySession(req: NextRequest): Promise<void> {
  const token = getSessionToken(req);
  if (!token) return;
  await prisma.authSession.deleteMany({
    where: { tokenHash: hashToken(token) },
  });
}

/**
 * Lightweight CSRF guard for cookie-authenticated mutating requests.
 * Returns a 403 response when the request is cross-origin.
 */
export function checkSameOrigin(req: NextRequest): NextResponse | null {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");

  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json(
          { error: true, msg: "cross-origin request blocked" },
          { status: 403 },
        );
      }
    } catch {
      return NextResponse.json(
        { error: true, msg: "cross-origin request blocked" },
        { status: 403 },
      );
    }
  } else {
    const site = req.headers.get("sec-fetch-site");
    if (site && site !== "same-origin" && site !== "none") {
      return NextResponse.json(
        { error: true, msg: "cross-origin request blocked" },
        { status: 403 },
      );
    }
  }
  return null;
}

export function getInviteCodes(): string[] {
  return (process.env.INVITE_CODE ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

export function isSignupEnabled(): boolean {
  return getInviteCodes().length > 0;
}

export function verifyInviteCode(input: unknown): boolean {
  if (typeof input !== "string" || !input.trim()) return false;
  const codes = getInviteCodes();
  if (codes.length === 0) return false;

  const provided = createHash("sha256").update(input.trim()).digest();
  let matched = false;
  for (const code of codes) {
    const expected = createHash("sha256").update(code).digest();
    if (timingSafeEqual(provided, expected)) matched = true;
  }
  return matched;
}
