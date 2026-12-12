/** What the server answers with and publishes about a stored session. */
import { type Session, sessionTotals, viewSession } from "../shared/poker-model.ts";

import type { SessionSummary, SessionView, Users } from "../shared/poker-api.js";
import type { PluginUser } from "@abinest/plugin-sdk-server";

/** The profiles screens need; a blank name counts as no name, so the email is shown. */
export function toUsers(
  users: readonly Pick<PluginUser, "id" | "name" | "email" | "avatarUpdatedAt">[],
): Users {
  return Object.fromEntries(
    users.map(({ id, name, email, avatarUpdatedAt }) => {
      const trimmed = name?.trim() ?? "";
      return [id, { name: trimmed.length > 0 ? trimmed : null, email, avatarUpdatedAt }];
    }),
  );
}

/** What one member may see of the session: other members' cards only after reveal. */
export function memberView(
  session: Session,
  viewerId: string,
  revision: number,
  users: Users,
): SessionView {
  return { ...viewSession(session, viewerId), revision, users };
}

/** The session's row in the list; it holds no card value. */
export function sessionSummary(session: Session, revision: number): SessionSummary {
  const { activeItem, votedIds } = viewSession(session, "");
  const { itemCount, estimatedCount, total } = sessionTotals(session);
  return {
    id: session.id,
    revision,
    title: session.title,
    deck: session.deck.preset,
    moderatorId: session.moderatorId,
    status: session.status,
    createdAt: session.createdAt,
    endedAt: session.endedAt,
    participants: session.participants,
    activeItem: activeItem && {
      id: activeItem.id,
      title: activeItem.title,
      status: activeItem.status,
    },
    votedIds,
    itemCount,
    estimatedCount,
    pendingCount: session.items.filter((item) => item.status === "pending").length,
    total,
  };
}
