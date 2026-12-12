/**
 * What the server and the panel exchange: route bodies, the views routes answer with, and live
 * events. It only imports types, which are erased, so it has no runtime dependency and both
 * TypeScript projects compile it.
 */
import type {
  Card,
  Deck,
  DeckPreset,
  Item,
  ItemStatus,
  Participant,
  Role,
  SessionStatus,
  SessionView as ModelSessionView,
} from "./poker-model.js";

// #region Requests

/** The query of `GET /sessions`; every other request also names its room. */
export interface RoomBody {
  roomId: string;
}

/** The query of `GET /session`, and the body of the actions that need nothing else. */
export interface SessionBody extends RoomBody {
  sessionId: string;
}

export interface CreateSessionBody extends RoomBody {
  title: string;
  deck: Deck;
}

export interface SetRoleBody extends SessionBody {
  userId: string;
  role: Role;
}

export interface AddItemBody extends SessionBody {
  title: string;
  description: string | null;
}

/** The body of the actions on one item: deleting it and starting its vote. */
export interface ItemBody extends SessionBody {
  itemId: string;
}

export interface EditItemBody extends ItemBody {
  title: string;
  description: string | null;
}

export interface CastVoteBody extends SessionBody {
  /** Null takes the card back. */
  card: Card | null;
}

export interface SaveEstimateBody extends SessionBody {
  card: Card;
}

/** The body of every `POST` route, by path. */
export interface RouteBodies {
  "/session/create": CreateSessionBody;
  "/session/end": SessionBody;
  "/session/join": SessionBody;
  "/session/leave": SessionBody;
  "/session/role": SetRoleBody;
  "/item/add": AddItemBody;
  "/item/edit": EditItemBody;
  "/item/delete": ItemBody;
  "/vote/start": ItemBody;
  "/vote/cast": CastVoteBody;
  "/vote/reveal": SessionBody;
  "/vote/restart": SessionBody;
  "/vote/estimate": SaveEstimateBody;
  "/vote/skip": SessionBody;
}

// #endregion

// #region Views

export interface MemberProfile {
  name: string | null;
  email: string;
  /** Changes with the profile photo; null when the member has none. */
  avatarUpdatedAt: string | null;
}

/** Profiles of the participants a response or event mentions, by user id. */
export type Users = Record<string, MemberProfile>;

/** One member's view of a session; also the answer of every `POST` route. */
export interface SessionView extends ModelSessionView {
  revision: number;
  users: Users;
}

/** One row of the session list. It holds no card value. */
export interface SessionSummary {
  id: string;
  revision: number;
  title: string;
  deck: DeckPreset;
  moderatorId: string;
  status: SessionStatus;
  createdAt: string;
  endedAt: string | null;
  participants: Participant[];
  activeItem: { id: string; title: string; status: ItemStatus } | null;
  /** Voters who have voted on the active item. */
  votedIds: string[];
  itemCount: number;
  estimatedCount: number;
  pendingCount: number;
  /** Sum of the estimates for a numeric deck; null otherwise. */
  total: number | null;
}

/** The answer of `GET /sessions`, newest session first. */
export interface SessionList {
  sessions: SessionSummary[];
  users: Users;
}

// #endregion

// #region Live events

export type ChannelName = "room" | "session";

/** The one event of the `room` channel. */
export type SummaryEventName = "session.summary";

export interface SummaryEvent {
  sessionId: string;
  revision: number;
  /** Absent, with `users`, when the row did not fit in one publish: reload the list. */
  summary?: SessionSummary;
  users?: Users;
}

/** The events of a `session` channel. */
export type SessionEventName =
  | "session.ended"
  | "participant.joined"
  | "participant.left"
  | "participant.role-changed"
  | "item.added"
  | "item.edited"
  | "item.deleted"
  | "vote.started"
  | "vote.cast"
  | "vote.revealed"
  | "vote.restarted"
  | "item.estimated"
  | "item.skipped"
  /** The change did not fit in one publish: it carries no patch. */
  | "session.changed";

/** What changed, by entity. Only the fields an event touches are set. */
export interface SessionPatch {
  session?: { status?: SessionStatus; endedAt?: string | null; activeItemId?: string | null };
  participants?: { upsert?: Participant[]; remove?: string[] };
  items?: { upsert?: Item[]; remove?: string[] };
  /** `revealedVotes` is null unless the active item is revealed. */
  vote?: { votedIds: string[]; revealedVotes: Record<string, Card> | null };
  users?: Users;
}

export interface SessionEvent {
  /** The session revision this change produced. */
  revision: number;
  actorId: string;
  patch?: SessionPatch;
}

// #endregion
