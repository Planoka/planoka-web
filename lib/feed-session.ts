const FEED_SESSION_STORAGE_KEY = "planoka_feed_session_id";
const REELS_SESSION_STORAGE_KEY = "planoka_reels_session_id";
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let memorySessionId: string | null = null;
let memoryReelsSessionId: string | null = null;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOrCreateFeedSessionId(): string {
  if (typeof window !== "undefined") {
    try {
      const stored = window.sessionStorage.getItem(FEED_SESSION_STORAGE_KEY);
      if (isValidUuid(stored)) {
        memorySessionId = stored;
        return stored;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  if (isValidUuid(memorySessionId)) return memorySessionId;

  const created = generateUuid();
  setFeedSessionId(created);
  return created;
}

export function setFeedSessionId(sessionId: string): void {
  if (!isValidUuid(sessionId)) return;
  memorySessionId = sessionId;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(FEED_SESSION_STORAGE_KEY, sessionId);
    } catch {
      // Ignore storage access errors
    }
  }
}

export function resetFeedSessionId(): string {
  const next = generateUuid();
  setFeedSessionId(next);
  return next;
}

export function getOrCreateReelsSessionId(): string {
  if (typeof window !== "undefined") {
    try {
      const stored = window.sessionStorage.getItem(REELS_SESSION_STORAGE_KEY);
      if (isValidUuid(stored)) {
        memoryReelsSessionId = stored;
        return stored;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  if (isValidUuid(memoryReelsSessionId)) return memoryReelsSessionId;

  const created = generateUuid();
  setReelsSessionId(created);
  return created;
}

export function setReelsSessionId(sessionId: string): void {
  if (!isValidUuid(sessionId)) return;
  memoryReelsSessionId = sessionId;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(REELS_SESSION_STORAGE_KEY, sessionId);
    } catch {
      // Ignore storage access errors
    }
  }
}

export function resetReelsSessionId(): string {
  const next = generateUuid();
  setReelsSessionId(next);
  return next;
}

export function extractFeedSessionHeader(headers: unknown): string | null {
  if (!headers || typeof headers !== "object") return null;
  const record = headers as Record<string, unknown>;
  const raw =
    record["x-feed-session-id"] ??
    record["X-Feed-Session-Id"] ??
    (typeof (headers as { get?: (name: string) => string | null }).get === "function"
      ? (headers as { get: (name: string) => string | null }).get("x-feed-session-id")
      : null);
  return isValidUuid(raw) ? raw.trim() : null;
}
