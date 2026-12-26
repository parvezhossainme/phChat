import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSessionUser } from "@/app/lib/auth";
import { getClientIp, rateLimit } from "../../rate-limit";
import { MAX_SESSIONS_PER_USER } from "@/app/lib/chat-sessions";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json(
      { error: true, msg: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const limit = rateLimit(`chats-get:${user.id}`, 120, 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: true, msg: "too many requests, please slow down" },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  try {
    const sessions = await prisma.chatSession.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: MAX_SESSIONS_PER_USER,
      select: { clientId: true, topic: true, payload: true, updatedAt: true },
    });
    return NextResponse.json(
      {
        sessions: sessions.map((s) => ({
          clientId: s.clientId,
          topic: s.topic,
          payload: s.payload,
          updatedAt: s.updatedAt.toISOString(),
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[ChatSync] list failed", (e as Error)?.name);
    return NextResponse.json(
      { error: true, msg: "unable to load conversations" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
