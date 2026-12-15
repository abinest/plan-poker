/**
 * How the room URL names the open session, and how a missing session is told apart from a failed
 * load. Pure and without imports, so the panel and the tests use the same code.
 */

/** The room's URL query, as the host passes it to the renderer. */
export type RoomQuery = Readonly<Record<string, string>>;

/** The query key that names the open session. */
export const SESSION_KEY = "session";

/** The session the room URL names; null for the list. */
export function sessionFromQuery(query: RoomQuery): string | null {
  const sessionId = query[SESSION_KEY];
  return sessionId === undefined || sessionId === "" ? null : sessionId;
}

/** The whole room query that shows the session, or the list for null. */
export function sessionQuery(sessionId: string | null): RoomQuery {
  return sessionId ? { [SESSION_KEY]: sessionId } : {};
}

/**
 * Whether a failed session load means the room has no such session. Another 404, such as
 * `ROOM_NOT_POKER`, is a failure like any other.
 */
export function isSessionMissing(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { status, pluginCode } = error as { status?: unknown; pluginCode?: unknown };
  return status === 404 && pluginCode === "SESSION_NOT_FOUND";
}
