import { useAccessStore } from "../store/access";
import { useChatStore } from "../store/chat";
import { stopChatSync } from "./chat-sync";

/**
 * Log out the current user:
 *  - revoke the server session and clear the HttpOnly cookie
 *  - stop chat sync and clear local conversations so the next user on this
 *    browser cannot see the previous user's history
 */
export async function logoutClient(): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    // Even if the network request fails, clear local state below.
  }

  stopChatSync();
  useAccessStore.getState().setUser(null);
  useChatStore.getState().clearSessions();
}
