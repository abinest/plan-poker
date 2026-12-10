/**
 * What an accepted action changed, worked out from the session before and after `reduce`: the rows
 * to write, and the event that tells the other screens. The rules stay in the model.
 */
import { isDeepStrictEqual } from "node:util";

import {
  type Action,
  type Card,
  type Item,
  type Participant,
  type Session,
  type SessionStatus,
  viewSession,
} from "../shared/poker-model.ts";

import type { SessionEventName, SessionPatch, Users } from "../shared/poker-api.js";

/** Every action on an existing session; creating one has no session event. */
export type SessionActionType = Exclude<Action["type"], "createSession">;

export interface VoteKey {
  itemId: string;
  userId: string;
}

export interface SessionWrites {
  /** Only the changed fields. */
  session: { status?: SessionStatus; endedAt?: string | null };
  participants: { insert: Participant[]; update: Participant[]; remove: string[] };
  /** Deleting an item also deletes its votes. */
  items: { insert: (Item & { position: number })[]; update: Item[]; remove: string[] };
  /** Applied in this order. */
  votes: {
    /** Items that lose every vote row. */
    clear: string[];
    remove: VoteKey[];
    upsert: (VoteKey & { card: Card })[];
  };
}

export interface SessionChanges {
  writes: SessionWrites;
  event: { name: SessionEventName; patch: SessionPatch };
}

const EVENT_NAMES: Readonly<Record<SessionActionType, SessionEventName>> = {
  endSession: "session.ended",
  join: "participant.joined",
  leave: "participant.left",
  setRole: "participant.role-changed",
  addItem: "item.added",
  editItem: "item.edited",
  deleteItem: "item.deleted",
  startVote: "vote.started",
  castVote: "vote.cast",
  reveal: "vote.revealed",
  revote: "vote.restarted",
  saveEstimate: "item.estimated",
  skip: "item.skipped",
};

function diffList<T>(before: readonly T[], after: readonly T[], idOf: (entry: T) => string) {
  const old = new Map(before.map((entry) => [idOf(entry), entry]));
  const kept = new Set(after.map(idOf));
  return {
    insert: after.filter((entry) => !old.has(idOf(entry))),
    update: after.filter(
      (entry) => old.has(idOf(entry)) && !isDeepStrictEqual(old.get(idOf(entry)), entry),
    ),
    remove: [...old.keys()].filter((id) => !kept.has(id)),
  };
}

/** The patch form of a list diff; undefined when the list did not change. */
function listPatch<T>({ insert, update, remove }: { insert: T[]; update: T[]; remove: string[] }) {
  const upsert = [...insert, ...update];
  if (upsert.length === 0 && remove.length === 0) return undefined;
  return {
    ...(upsert.length > 0 && { upsert }),
    ...(remove.length > 0 && { remove }),
  };
}

/** The session fields that changed, among those given. */
function changedFields<K extends "status" | "endedAt" | "activeItemId">(
  before: Session,
  after: Session,
  keys: readonly K[],
): Partial<Pick<Session, K>> {
  return Object.fromEntries(
    keys.filter((key) => before[key] !== after[key]).map((key) => [key, after[key]]),
  ) as Partial<Pick<Session, K>>;
}

/**
 * `before.votes` and `after.votes` belong to each session's active item. Revealed votes stay with
 * an item that stops being active; votes nobody saw are deleted.
 */
function voteWrites(before: Session, after: Session): SessionWrites["votes"] {
  const votes: SessionWrites["votes"] = { clear: [], remove: [], upsert: [] };
  const from = before.activeItemId;
  const to = after.activeItemId;
  if (from !== to) {
    const left = before.items.find((item) => item.id === from);
    if (left?.status === "voting") votes.clear.push(left.id);
    // An item voted again starts without the votes of its earlier reveal.
    if (to !== null) votes.clear.push(to);
  }
  if (to === null) return votes;

  const old = from === to ? before.votes : {};
  for (const userId of Object.keys(old)) {
    if (!Object.hasOwn(after.votes, userId)) votes.remove.push({ itemId: to, userId });
  }
  for (const [userId, card] of Object.entries(after.votes)) {
    if (old[userId] !== card) votes.upsert.push({ itemId: to, userId, card });
  }
  return votes;
}

/** Who has voted on the active item, and the cards once revealed. The only source of card values. */
function voteState(session: Session): NonNullable<SessionPatch["vote"]> {
  const { votedIds, revealedVotes } = viewSession(session, "");
  return { votedIds, revealedVotes };
}

export function sessionChanges(
  action: SessionActionType,
  before: Session,
  after: Session,
  context: {
    /** The highest item position in the session, 0 when it has none. */
    lastPosition: number;
    /** Profiles of the members the action may add. */
    users?: Users;
  },
): SessionChanges {
  const participants = diffList(before.participants, after.participants, (p) => p.userId);
  const items = diffList(before.items, after.items, (item) => item.id);

  const patch: SessionPatch = {};
  const session = changedFields(before, after, ["status", "endedAt", "activeItemId"]);
  if (Object.keys(session).length > 0) patch.session = session;
  const participantsPatch = listPatch(participants);
  if (participantsPatch) patch.participants = participantsPatch;
  const itemsPatch = listPatch(items);
  if (itemsPatch) patch.items = itemsPatch;

  const vote = voteState(after);
  // A changed card leaves the vote state as it was, but the event still says who has voted.
  if (
    action === "castVote" ||
    before.activeItemId !== after.activeItemId ||
    !isDeepStrictEqual(voteState(before), vote)
  ) {
    patch.vote = vote;
  }

  const joined = participants.insert.flatMap(({ userId }) => {
    const profile = context.users?.[userId];
    return profile ? [[userId, profile] as const] : [];
  });
  if (joined.length > 0) patch.users = Object.fromEntries(joined);

  return {
    writes: {
      session: changedFields(before, after, ["status", "endedAt"]),
      participants,
      items: {
        insert: items.insert.map((item, index) => ({
          ...item,
          position: context.lastPosition + index + 1,
        })),
        update: items.update,
        remove: items.remove,
      },
      votes: voteWrites(before, after),
    },
    event: { name: EVENT_NAMES[action], patch },
  };
}
