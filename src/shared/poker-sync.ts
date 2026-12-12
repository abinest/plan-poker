/**
 * How a screen follows a session's live events. Every function is pure and the imports are only
 * types, so the panel store and the tests use the same code.
 */
import type { SessionEvent, SessionPatch, SessionView } from "./poker-api.js";

export type SyncDecision = "apply" | "ignore" | "reload";

/**
 * What a screen showing revision `shown` does with an event. A member's own change is reloaded:
 * it may come from another of their screens, and the event never carries their card.
 */
export function decideUpdate(shown: number, event: SessionEvent, me: string): SyncDecision {
  if (event.revision <= shown) return "ignore";
  if (event.patch === undefined || event.revision > shown + 1 || event.actorId === me) {
    return "reload";
  }
  return "apply";
}

/** Replaces entries in place, appends new ones and drops the removed ones. */
function patchList<T>(
  list: T[],
  change: { upsert?: T[]; remove?: string[] } | undefined,
  idOf: (entry: T) => string,
): T[] {
  if (!change) return list;
  const next = list.filter((entry) => !change.remove?.includes(idOf(entry)));
  for (const entry of change.upsert ?? []) {
    const index = next.findIndex((candidate) => idOf(candidate) === idOf(entry));
    if (index < 0) next.push(entry);
    else next[index] = entry;
  }
  return next;
}

/** The view `me` has after the event's patch; the given view is not changed. */
export function applyPatch(
  view: SessionView,
  revision: number,
  patch: SessionPatch,
  me: string,
): SessionView {
  const session = {
    ...view.session,
    ...patch.session,
    participants: patchList(view.session.participants, patch.participants, (p) => p.userId),
    items: patchList(view.session.items, patch.items, (item) => item.id),
  };
  const votedIds = patch.vote ? patch.vote.votedIds : view.votedIds;
  const revealedVotes = patch.vote ? patch.vote.revealedVotes : view.revealedVotes;
  return {
    revision,
    session,
    users: { ...view.users, ...patch.users },
    activeItem: session.items.find((item) => item.id === session.activeItemId) ?? null,
    viewer: {
      participant: session.participants.find((p) => p.userId === me) ?? null,
      isModerator: session.moderatorId === me,
    },
    votedIds,
    // The viewer's card stays what it was until the vote drops it or the reveal states it.
    myVote: votedIds.includes(me) ? (revealedVotes?.[me] ?? view.myVote) : null,
    revealedVotes,
  };
}
