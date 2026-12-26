import { NextRequest, NextResponse } from "next/server";
import { getServerSideConfig } from "../config/server";
import { isAllowedPhChatModel } from "../config/phchat";
import { getClientIp, rateLimit } from "./rate-limit";
import type { AuthedRequest } from "./auth";

const MAX_BODY_BYTES = 8 * 1024 * 1024; // 8 MB practical cap
const CHAT_PATH = "v1/chat/completions";

function jsonError(msg: string, status: number, extraHeaders?: HeadersInit) {
  return NextResponse.json(
    { error: true, msg },
    { status, headers: extraHeaders },
  );
}

/**
 * Server-side OpenAI-compatible proxy for TokenHarbor.
 *
 * Security invariants:
 *  - upstream base URL comes ONLY from the server environment (BASE_URL)
 *  - only /v1/chat/completions is proxied
 *  - the model must be in the verified phChat allowlist (Free or Agent Pass)
 *  - the server-side API key is injected by auth() and never sent to the client
 *  - no client-supplied upstream URL / header override is honoured
 */
export async function requestOpenai(req: NextRequest) {
  const serverConfig = getServerSideConfig();

  if (req.method !== "POST") {
    return jsonError("method not allowed", 405);
  }

  const ip = getClientIp(req);
  const user = (req as AuthedRequest).__phchatUser;
  const ipLimit = rateLimit(`chat:${ip}`, 60, 60 * 1000);
  const userLimit = rateLimit(
    `chat-user:${user?.id ?? ip}`,
    60,
    60 * 1000,
  );
  if (!ipLimit.ok || !userLimit.ok) {
    return jsonError("too many requests, please slow down", 429, {
      "Retry-After": String(
        Math.max(ipLimit.retryAfterSeconds, userLimit.retryAfterSeconds),
      ),
    });
  }

  // Fixed upstream path. The catch-all route only forwards here for
  // /api/openai/v1/chat/completions, but re-check to be safe.
  const path = req.nextUrl.pathname.replace(/^\/api\/openai\//, "");
  if (path !== CHAT_PATH) {
    return jsonError("you are not allowed to request " + path, 403);
  }

  let rawBody = "";
  try {
    rawBody = await req.text();
  } catch {
    return jsonError("failed to read request body", 400);
  }

  if (rawBody.length > MAX_BODY_BYTES) {
    return jsonError("request body too large", 413);
  }

  let jsonBody: {
    model?: unknown;
    messages?: unknown;
    stream?: unknown;
    [key: string]: unknown;
  };
  try {
    jsonBody = JSON.parse(rawBody);
  } catch {
    return jsonError("invalid JSON body", 400);
  }

  if (!jsonBody || typeof jsonBody !== "object") {
    return jsonError("invalid request body", 400);
  }

  // Server-side model allowlist enforcement. Never fall back to another model.
  if (!isAllowedPhChatModel(jsonBody.model)) {
    console.warn(
      "[OpenAI] blocked model request:",
      typeof jsonBody.model === "string" ? jsonBody.model : "<invalid>",
    );
    return jsonError(
      `model ${String(jsonBody.model)} is not allowed on this server`,
      403,
    );
  }

  if (!Array.isArray(jsonBody.messages) || jsonBody.messages.length === 0) {
    return jsonError("messages must be a non-empty array", 400);
  }

  // Upstream base URL is server-configured only. Do not fall back to
  // api.openai.com; phChat only talks to the configured TokenHarbor gateway.
  let baseUrl = (serverConfig.baseUrl ?? "").trim();
  if (!baseUrl) {
    return jsonError("upstream base URL is not configured", 500);
  }
  if (!baseUrl.startsWith("https://")) {
    return jsonError("upstream base URL must use https", 500);
  }
  if (baseUrl.endsWith("/")) {
    baseUrl = baseUrl.slice(0, -1);
  }

  const authValue = req.headers.get("Authorization") ?? "";
  if (!authValue) {
    return jsonError("missing upstream credentials", 500);
  }

  const fetchUrl = `${baseUrl}/${CHAT_PATH}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10 * 60 * 1000);

  const fetchOptions: RequestInit = {
    headers: {
      "Content-Type": "application/json",
      Accept: jsonBody.stream ? "text/event-stream" : "application/json",
      "Cache-Control": "no-store",
      Authorization: authValue,
    },
    method: "POST",
    body: rawBody,
    redirect: "manual",
    signal: controller.signal,
  };

  try {
    const res = await fetch(fetchUrl, fetchOptions);

    // Copy only safe response headers; never forward cookies or auth headers.
    const newHeaders = new Headers();
    const passthrough = [
      "content-type",
      "cache-control",
      "retry-after",
      "x-request-id",
      "x-ratelimit-limit-requests",
      "x-ratelimit-remaining-requests",
      "x-ratelimit-reset-requests",
    ];
    for (const name of passthrough) {
      const value = res.headers.get(name);
      if (value) newHeaders.set(name, value);
    }
    newHeaders.delete("www-authenticate");
    // Vercel compresses responses; avoid stale upstream content-encoding.
    newHeaders.delete("content-encoding");
    newHeaders.set("X-Accel-Buffering", "no");
    newHeaders.set("Cache-Control", "no-store");

    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: newHeaders,
    });
  } catch (e) {
    console.error("[OpenAI] upstream request failed", e);
    return jsonError("upstream request failed", 502);
  } finally {
    clearTimeout(timeoutId);
  }
}
