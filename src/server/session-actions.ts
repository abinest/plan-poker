/**
 * The path of every request: an action locks its session, runs the model's `reduce` against what is
 * stored, writes the difference and, once committed, tells the other screens.
 */
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

import { type Action, type Deck, type Session, reduce } from "../shared/poker-model.ts";

import { modelError } from "./errors.ts";
import { type SessionActionType, sessionChanges } from "./session-changes.ts";
import { memberView, sessionSummary } from "./views.ts";

import type { SessionList, SessionView, Users } from "../shared/poker-api.js";
import type { Live } from "./live.js";
import type { SessionRepository, StoredSession } from "./session-repository.js";
import type { PluginLogger } from "@abinest/plugin-sdk-server";

export interface ActionContext {
  repository: SessionRepository;
  live: Live;
  profiles(userIds: readonly string[]): Promise<Users>;
  log: PluginLogger;
}

/** An action on an existing session, as the server built it. */
export type SessionAction = Extract<Action, { type: SessionActionType }>;

const participantIds = (session: Session) => session.participants.map((p) => p.userId);

/** Names are a nicety: a stored action must not look failed because their lookup did. */
async function profilesOf(context: ActionContext, userIds: readonly string[]): Promise<Users> {
  try {
    return await context.profiles(userIds);
  } catch (error) {
    context.log.warn(`user lookup failed: ${String(error)}`);
    return {};
  }
}

function isMissingRow(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2025";
}

/** The stored session, if it exists and belongs to the room; otherwise it is not found. */
function inRoom(stored: StoredSession | null, roomId: string): StoredSession {
  if (stored?.roomId !== roomId) throw modelError("session-not-found");
  return stored;
}

export async function runAction(
  context: ActionContext,
  request: { roomId: string; actorId: string; action: SessionAction },
): Promise<SessionView> {
  const { roomId, actorId, action } = request;
  const { sessionId } = action;
  // Looked up before the transaction, so the lock is not held across a call to the host.
  const joining = action.type === "join" ? await profilesOf(context, [actorId]) : {};

  const done = await context.repository.transaction(async (tx) => {
    try {
      await tx.lock(sessionId);
    } catch (error) {
      if (isMissingRow(error)) throw modelError("session-not-found");
      throw error;
    }
    const stored = inRoom(await tx.load(sessionId), roomId);
    const result = reduce({ sessions: [stored.session] }, actorId, action);
    if (!result.ok) throw modelError(result.error);
    const [after] = result.state.sessions;
    if (!after) throw modelError("session-not-found");
    const changes = sessionChanges(action.type, stored.session, after, {
      lastPosition: stored.lastPosition,
      users: joining,
    });
    await tx.write(sessionId, changes.writes);
    return { before: stored.session, after, revision: stored.revision, event: changes.event };
  });

  const { before, after, revision, event } = done;
  const users = await profilesOf(context, participantIds(after));
  await context.live.sessionChanged(roomId, sessionId, event.name, {
    revision,
    actorId,
    patch: event.patch,
  });
  // A list row shows less than the session holds, so an action may leave it as it was.
  const summary = sessionSummary(after, revision);
  if (!isDeepStrictEqual(summary, sessionSummary(before, revision))) {
    await context.live.summaryChanged(roomId, { sessionId, revision, summary, users });
  }
  return memberView(after, actorId, revision, users);
}

export async function createSession(
  context: ActionContext,
  request: { roomId: string; actorId: string; title: string; deck: Deck },
): Promise<SessionView> {
  const { roomId, actorId, title, deck } = request;
  const result = reduce({ sessions: [] }, actorId, {
    type: "createSession",
    id: randomUUID(),
    title,
    deck,
    now: new Date().toISOString(),
  });
  if (!result.ok) throw modelError(result.error);
  const [session] = result.state.sessions;
  if (!session) throw modelError("session-not-found");
  await context.repository.create(roomId, session);

  const users = await profilesOf(context, participantIds(session));
  await context.live.summaryChanged(roomId, {
    sessionId: session.id,
    revision: 0,
    summary: sessionSummary(session, 0),
    users,
  });
  return memberView(session, actorId, 0, users);
}

export async function readSession(
  context: ActionContext,
  request: { roomId: string; viewerId: string; sessionId: string },
): Promise<SessionView> {
  const stored = inRoom(await context.repository.find(request.sessionId), request.roomId);
  const users = await context.profiles(participantIds(stored.session));
  return memberView(stored.session, request.viewerId, stored.revision, users);
}

export async function listSessions(context: ActionContext, roomId: string): Promise<SessionList> {
  const stored = await context.repository.list(roomId);
  const userIds = new Set(stored.flatMap(({ session }) => participantIds(session)));
  return {
    sessions: stored.map(({ session, revision }) => sessionSummary(session, revision)),
    users: await context.profiles([...userIds]),
  };
}
