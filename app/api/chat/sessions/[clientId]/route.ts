import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/app/lib/prisma";
import { checkSameOrigin, getSessionUser } from "@/app/lib/auth";
import { rateLimit } from "../../../rate-limit";
import {
  isValidClientId,
  MAX_SESSIONS_PER_USER,
  prepareSessionPayload,
} from "@/app/lib/chat-sessions";

export const runtime = "nodejs";

const MAX_RAW_BODY_BYTES = 2 * 1024 * 1024 + 16 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { clientId: string } },
) {
  const csrf = checkSameOrigin(req);
  if (csrf) return csrf;

  const user = await getSessionUser(req);
  if (!user) return json({ error: true, msg: "unauthorized" }, 401);

  const clientId = params.clientId;
  if (!isValidClientId(clientId)) {
    return json({ error: true, msg: "invalid session id" }, 400);
  }

  const limit = rateLimit(`chats-put:${user.id}`, 120, 60 * 1000);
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

  let raw = "";
  try {
    raw = await req.text();
  } catch {
    return json({ error: true, msg: "failed to read request body" }, 400);
  }
  if (raw.length > MAX_RAW_BODY_BYTES) {
    return json({ error: true, msg: "session is too large to sync" }, 413);
  }

  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ error: true, msg: "invalid JSON body" }, 400);
  }

  const prepared = prepareSessionPayload(clientId, input);
  if (!prepared.ok) {
    return json({ error: true, msg: prepared.error }, prepared.status);
  }

  try {
    const existing = await prisma.chatSession.findUnique({
      where: { userId_clientId: { userId: user.id, clientId } },
      select: { id: true },
    });

    if (!existing) {
      const count = await prisma.chatSession.count({
        where: { userId: user.id },
      });
      if (count >= MAX_SESSIONS_PER_USER) {
        return json(
          { error: true, msg: "conversation limit reached" },
          403,
        );
      }
    }

    const saved = await prisma.chatSession.upsert({
      where: { userId_clientId: { userId: user.id, clientId } },
      create: {
        userId: user.id,
        clientId,
        topic: prepared.topic,
        payload: prepared.payload as Prisma.InputJsonValue,
      },
      update: {
        topic: prepared.topic,
        payload: prepared.payload as Prisma.InputJsonValue,
      },
      select: { updatedAt: true },
    });

    return json({ ok: true, updatedAt: saved.updatedAt.toISOString() });
  } catch (e) {
    console.error("[ChatSync] save failed", (e as Error)?.name);
    return json({ error: true, msg: "unable to save conversation" }, 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { clientId: string } },
) {
  const csrf = checkSameOrigin(req);
  if (csrf) return csrf;

  const user = await getSessionUser(req);
  if (!user) return json({ error: true, msg: "unauthorized" }, 401);

  const clientId = params.clientId;
  if (!isValidClientId(clientId)) {
    return json({ error: true, msg: "invalid session id" }, 400);
  }

  try {
    // Scoped to the current user: users can only delete their own sessions.
    const result = await prisma.chatSession.deleteMany({
      where: { userId: user.id, clientId },
    });
    return json({ ok: true, deleted: result.count });
  } catch (e) {
    console.error("[ChatSync] delete failed", (e as Error)?.name);
    return json({ error: true, msg: "unable to delete conversation" }, 500);
  }
}
