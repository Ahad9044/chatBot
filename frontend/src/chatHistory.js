const PREFIX = "agentic-chat-history";
const MAX_STORED = 80;
/** Only last N messages are sent to the API (keeps Groq fast). */
export const MAX_API_HISTORY = 20;

function storageKey(usecase) {
  return `${PREFIX}:${usecase}`;
}

export function loadChatHistory(usecase) {
  try {
    const raw = localStorage.getItem(storageKey(usecase));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(usecase, messages) {
  try {
    const trimmed = messages.slice(-MAX_STORED);
    localStorage.setItem(storageKey(usecase), JSON.stringify(trimmed));
  } catch {
    /* quota or private mode */
  }
}

/** Trim history for API: recent turns only, drop bulky tool payloads. */
export function trimHistoryForApi(messages, limit = MAX_API_HISTORY) {
  const recent = messages.slice(-limit);
  return recent
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role,
      content: String(m.content || "").slice(0, 2500),
    }));
}

export function clearChatHistory(usecase) {
  try {
    localStorage.removeItem(storageKey(usecase));
  } catch {
    /* ignore */
  }
}
