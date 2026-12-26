export const MAX_SESSION_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MB per session
export const MAX_SESSIONS_PER_USER = 300;
export const MAX_SYNC_BATCH = 50;

const CLIENT_ID_RE = /^[A-Za-z0-9_-]{1,100}$/;

export function isValidClientId(id: unknown): id is string {
  return typeof id === "string" && CLIENT_ID_RE.test(id);
}

export type PreparedSession =
  | {
      ok: true;
      topic: string;
      payload: Record<string, unknown>;
    }
  | { ok: false; error: string; status: number };

/**
 * Validate and whitelist a NextChat ChatSession object before storing it.
 * Only known top-level fields are persisted.
 */
export function prepareSessionPayload(
  clientId: string,
  input: unknown,
): PreparedSession {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "invalid session payload", status: 400 };
  }

  const obj = input as Record<string, unknown>;

  if (obj.id !== undefined && obj.id !== clientId) {
    return { ok: false, error: "session id mismatch", status: 400 };
  }
  if (!Array.isArray(obj.messages)) {
    return { ok: false, error: "messages must be an array", status: 400 };
  }

  const topic = typeof obj.topic === "string" ? obj.topic.slice(0, 500) : "";

  const payload: Record<string, unknown> = {
    id: clientId,
    topic,
    memoryPrompt:
      typeof obj.memoryPrompt === "string" ? obj.memoryPrompt : "",
    messages: obj.messages,
    stat:
      obj.stat && typeof obj.stat === "object"
        ? obj.stat
        : { tokenCount: 0, wordCount: 0, charCount: 0 },
    lastUpdate:
      typeof obj.lastUpdate === "number" && Number.isFinite(obj.lastUpdate)
        ? obj.lastUpdate
        : Date.now(),
    lastSummarizeIndex:
      typeof obj.lastSummarizeIndex === "number"
        ? obj.lastSummarizeIndex
        : 0,
    mask: obj.mask && typeof obj.mask === "object" ? obj.mask : null,
  };

  if (typeof obj.clearContextIndex === "number") {
    payload.clearContextIndex = obj.clearContextIndex;
  }

  const size = Buffer.byteLength(JSON.stringify(payload), "utf8");
  if (size > MAX_SESSION_PAYLOAD_BYTES) {
    return {
      ok: false,
      error: "session is too large to sync",
      status: 413,
    };
  }

  return { ok: true, topic, payload };
}
