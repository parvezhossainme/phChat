import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/app/lib/prisma";
import { checkSameOrigin, getSessionUser } from "@/app/lib/auth";
import { rateLimit } from "../../../rate-limit";
import {
  isValidClientId,
  MAX_SESSIONS_PER_USER,
  MAX_SYNC_BATCH,
  prepareSessionPayload,
} from "@/app/lib/chat-sessions";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 8 * 1024 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Bulk upsert of local sessions after login (first-time migration of
 * browser history into Postgres). Always scoped to the current user.
 */
export async function POST(req: NextRequest) {
  const csrf = checkSameOrigin(req);
  if (csrf) return csrf;

  const user = await getSessionUser(req);
  if (!user) return json({ error: true, msg: "unauthorized" }, 401);

  const limit = rateLimit(`chats-sync:${user.id}`, 20, 60 * 1000);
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
  if (raw.length > MAX_BODY_BYTES) {
    return json({ error: true, msg: "sync payload too large" }, 413);
  }

  let body: { sessions?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: true, msg: "invalid JSON body" }, 400);
  }

  if (!Array.isArray(body?.sessions)) {
    return json({ error: true, msg: "sessions must be an array" }, 400);
  }
  if (body.sessions.length > MAX_SYNC_BATCH) {
    return json(
      { error: true, msg: `at most ${MAX_SYNC_BATCH} sessions per sync` },
      400,
    );
  }

  const preparedList: {
    clientId: string;
    topic: string;
    payload: Record<string, unknown>;
  }[] = [];

  for (const item of body.sessions) {
    if (!item || typeof item !== "object") {
      return json({ error: true, msg: "invalid session in batch" }, 400);
    }
    const clientId = (item as { id?: unknown }).id;
    if (!isValidClientId(clientId)) {
      return json({ error: true, msg: "invalid session id in batch" }, 400);
    }
    const prepared = prepareSessionPayload(clientId, item);
    if (!prepared.ok) {
      return json({ error: true, msg: prepared.error }, prepared.status);
    }
    preparedList.push({
      clientId,
      topic: prepared.topic,
      payload: prepared.payload,
    });
  }

  if (preparedList.length === 0) {
    return json({ ok: true, synced: 0 });
  }

  try {
    const existing = await prisma.chatSession.findMany({
      where: { userId: user.id },
      select: { clientId: true },
    });
    const existingIds = new Set(existing.map((e) => e.clientId));
    const newCount = preparedList.filter(
      (p) => !existingIds.has(p.clientId),
    ).length;

    if (existingIds.size + newCount > MAX_SESSIONS_PER_USER) {
      return json(
        { error: true, msg: "conversation limit reached" },
        403,
      );
    }

    await prisma.$transaction(
      preparedList.map((item) =>
        prisma.chatSession.upsert({
          where: {
            userId_clientId: { userId: user.id, clientId: item.clientId },
          },
          create: {
            userId: user.id,
            clientId: item.clientId,
            topic: item.topic,
            payload: item.payload as Prisma.InputJsonValue,
          },
          update: {
            topic: item.topic,
            payload: item.payload as Prisma.InputJsonValue,
          },
        }),
      ),
    );

    return json({ ok: true, synced: preparedList.length });
  } catch (e) {
    console.error("[ChatSync] bulk sync failed", (e as Error)?.name);
    return json({ error: true, msg: "unable to sync conversations" }, 500);
  }
}
