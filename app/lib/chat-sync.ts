import { useAccessStore } from "../store/access";
import { ChatSession, useChatStore } from "../store/chat";

/**
 * Client-side chat history sync with Postgres (via /api/chat/sessions).
 *
 * - IndexedDB remains the local cache; Postgres is the source of truth after
 *   login so conversations follow the user across devices.
 * - Local changes are debounced and pushed as PUT requests.
 * - Deletions are propagated with DELETE requests.
 * - Sync is scoped to the logged-in user's session cookie on the server.
 */

const SYNC_DEBOUNCE_MS = 1500;
const SYNC_RETRY_MS = 5000;
const SYNC_BATCH_SIZE = 50;

let unsubscribe: (() => void) | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let isApplyingRemote = false;
let pulledUserId: string | null = null;
let pullPromise: Promise<void> | null = null;

let knownIds = new Set<string>();
let remoteIds = new Set<string>();
let lastSyncedUpdate = new Map<string, number>();

function normalizeRemoteSession(
  clientId: string,
  payload: unknown,
): ChatSession | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Partial<ChatSession>;
  return {
    ...(p as ChatSession),
    id: clientId,
    topic: typeof p.topic === "string" ? p.topic : "",
    memoryPrompt: typeof p.memoryPrompt === "string" ? p.memoryPrompt : "",
    messages: Array.isArray(p.messages) ? p.messages : [],
    stat: p.stat ?? { tokenCount: 0, wordCount: 0, charCount: 0 },
    lastUpdate:
      typeof p.lastUpdate === "number" && Number.isFinite(p.lastUpdate)
        ? p.lastUpdate
        : 0,
    lastSummarizeIndex:
      typeof p.lastSummarizeIndex === "number" ? p.lastSummarizeIndex : 0,
  };
}

function clearTimers() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleFlush(delay = SYNC_DEBOUNCE_MS) {
  if (!useAccessStore.getState().user) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void flushChats();
  }, delay);
}

function scheduleRetry() {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flushChats();
  }, SYNC_RETRY_MS);
}

async function flushChats(): Promise<void> {
  const user = useAccessStore.getState().user;
  if (!user) return;

  const sessions = useChatStore.getState().sessions ?? [];
  const currentIds = new Set(sessions.map((s) => s.id));

  // Propagate deletions for sessions that existed in the last sync.
  for (const id of Array.from(knownIds)) {
    if (!currentIds.has(id)) {
      knownIds.delete(id);
      remoteIds.delete(id);
      lastSyncedUpdate.delete(id);
      fetch(`/api/chat/sessions/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(() => {});
    }
  }

  for (const session of sessions) {
    if (!session?.id) continue;
    knownIds.add(session.id);

    // Do not persist mid-stream snapshots.
    if (
      Array.isArray(session.messages) &&
      session.messages.some((m) => m.streaming)
    ) {
      continue;
    }

    if (lastSyncedUpdate.get(session.id) === session.lastUpdate) continue;

    // Do not create DB rows for the empty placeholder conversation.
    if (
      (session.messages?.length ?? 0) === 0 &&
      !remoteIds.has(session.id)
    ) {
      lastSyncedUpdate.set(session.id, session.lastUpdate);
      continue;
    }

    try {
      const res = await fetch(
        `/api/chat/sessions/${encodeURIComponent(session.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(session),
        },
      );

      if (res.ok) {
        remoteIds.add(session.id);
        lastSyncedUpdate.set(session.id, session.lastUpdate);
      } else if (res.status === 413 || res.status === 403) {
        // Too large / limit reached: don't loop forever on the same payload.
        lastSyncedUpdate.set(session.id, session.lastUpdate);
      } else {
        scheduleRetry();
        break;
      }
    } catch {
      scheduleRetry();
      break;
    }
  }
}

export function startChatSync() {
  if (unsubscribe) return;
  unsubscribe = useChatStore.subscribe(() => {
    if (isApplyingRemote) return;
    if (!useAccessStore.getState().user) return;
    scheduleFlush();
  });
}

export function stopChatSync() {
  clearTimers();
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  pulledUserId = null;
  knownIds = new Set();
  remoteIds = new Set();
  lastSyncedUpdate = new Map();
}

/**
 * Pull conversations for the logged-in user, merge with local history
 * (newest lastUpdate wins), push local-only/newer sessions, and replace the
 * local store with the merged result.
 */
export function pullChats(force = false): Promise<void> {
  const user = useAccessStore.getState().user;
  if (!user) return Promise.resolve();
  if (!force && pulledUserId === user.id) return Promise.resolve();
  if (pullPromise) return pullPromise;

  pullPromise = (async () => {
    try {
      const res = await fetch("/api/chat/sessions", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        sessions?: { clientId: string; payload: unknown }[];
      };

      const remoteMap = new Map<string, ChatSession>();
      for (const item of data.sessions ?? []) {
        const s = normalizeRemoteSession(item.clientId, item.payload);
        if (s) remoteMap.set(s.id, s);
      }

      const localSessions = useChatStore.getState().sessions ?? [];
      const localMap = new Map<string, ChatSession>();
      for (const s of localSessions) {
        if (s?.id) localMap.set(s.id, s);
      }

      const mergedMap = new Map<string, ChatSession>();
      const toPush: ChatSession[] = [];
      const allIds = new Set([...remoteMap.keys(), ...localMap.keys()]);

      for (const id of allIds) {
        const remote = remoteMap.get(id);
        const local = localMap.get(id);

        if (remote && local) {
          const localCount = local.messages?.length ?? 0;
          const remoteCount = remote.messages?.length ?? 0;
          const localUpdated = Number(local.lastUpdate) || 0;
          const remoteUpdated = Number(remote.lastUpdate) || 0;
          if (localCount === 0 && remoteCount > 0) {
            // Never let a fresh empty placeholder hide a saved conversation.
            mergedMap.set(id, remote);
          } else if (localUpdated > remoteUpdated) {
            mergedMap.set(id, local);
            toPush.push(local);
          } else {
            mergedMap.set(id, remote);
          }
        } else if (remote) {
          mergedMap.set(id, remote);
        } else if (local) {
          // Local-only sessions: push non-empty ones; ignore empty placeholders.
          if ((local.messages?.length ?? 0) > 0) {
            mergedMap.set(id, local);
            toPush.push(local);
          }
        }
      }

      const syncedLocalIds = new Set<string>();
      for (let i = 0; i < toPush.length; i += SYNC_BATCH_SIZE) {
        const batch = toPush.slice(i, i + SYNC_BATCH_SIZE);
        try {
          const pushRes = await fetch("/api/chat/sessions/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessions: batch }),
          });
          if (pushRes.ok) {
            batch.forEach((s) => syncedLocalIds.add(s.id));
          }
        } catch {
          // Keep local data; a later change will retry via flushChats.
        }
      }

      const merged = Array.from(mergedMap.values()).sort(
        (a, b) => (Number(b.lastUpdate) || 0) - (Number(a.lastUpdate) || 0),
      );

      isApplyingRemote = true;
      try {
        if (merged.length > 0) {
          useChatStore.setState({
            sessions: merged,
            currentSessionIndex: 0,
          });
        }
      } finally {
        isApplyingRemote = false;
      }

      knownIds = new Set(merged.map((s) => s.id));
      remoteIds = new Set(remoteMap.keys());
      syncedLocalIds.forEach((id) => remoteIds.add(id));

      lastSyncedUpdate = new Map();
      for (const s of merged) {
        const isRemote = remoteIds.has(s.id);
        if (isRemote) {
          // If local was newer but the push failed, leave it unsynced so a
          // later change retries.
          const local = localMap.get(s.id);
          const remote = remoteMap.get(s.id);
          const pushed = syncedLocalIds.has(s.id);
          const remoteNewest =
            remote &&
            (Number(remote.lastUpdate) || 0) >= (Number(local?.lastUpdate) || 0);
          if (remoteNewest || pushed) {
            lastSyncedUpdate.set(s.id, s.lastUpdate);
          }
        } else {
          // Local-only empty placeholder: mark as seen, don't push.
          lastSyncedUpdate.set(s.id, s.lastUpdate);
        }
      }

      pulledUserId = user.id;
      startChatSync();
    } catch (e) {
      console.error("[ChatSync] pull failed", e);
    } finally {
      pullPromise = null;
    }
  })();

  return pullPromise;
}
