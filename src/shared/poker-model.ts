/**
 * Planning poker session rules, shared by the panel store and the tests, and later by the server.
 * It has no imports so the server (NodeNext) and panel (Bundler) TypeScript projects both compile it.
 * Every function is pure: `reduce` returns a new state and never mutates its input.
 */

// #region Decks

export type Card = string;

export const QUESTION_CARD: Card = "?";
export const COFFEE_CARD: Card = "coffee";

export type DeckPreset = "fibonacci" | "tshirt" | "custom";

export interface Deck {
  preset: DeckPreset;
  /** The regular cards, in deck order. */
  cards: Card[];
  question: boolean;
  coffee: boolean;
}

export const PRESET_CARDS: Readonly<Record<Exclude<DeckPreset, "custom">, readonly Card[]>> = {
  fibonacci: ["0", "1", "2", "3", "5", "8", "13", "21"],
  tshirt: ["XS", "S", "M", "L", "XL"],
};

export const CUSTOM_DECK_MIN_CARDS = 2;
export const CUSTOM_DECK_MAX_CARDS = 20;
export const CUSTOM_CARD_MAX_LENGTH = 4;
export const SESSION_TITLE_MAX_LENGTH = 80;
export const ITEM_TITLE_MAX_LENGTH = 120;
export const ITEM_DESCRIPTION_MAX_LENGTH = 1000;

export function presetDeck(
  preset: Exclude<DeckPreset, "custom">,
  options: { question?: boolean; coffee?: boolean } = {},
): Deck {
  return {
    preset,
    cards: [...PRESET_CARDS[preset]],
    question: options.question ?? true,
    coffee: options.coffee ?? true,
  };
}

export function isSpecialCard(card: Card): boolean {
  return card === QUESTION_CARD || card === COFFEE_CARD;
}

/** Every card a voter can pick: the regular cards, then "?" and coffee when the deck has them. */
export function deckCards(deck: Deck): Card[] {
  const cards = [...deck.cards];
  if (deck.question) cards.push(QUESTION_CARD);
  if (deck.coffee) cards.push(COFFEE_CARD);
  return cards;
}

const NUMERIC_CARD = /^\d+(\.\d+)?$/;

/** A deck is numeric when every regular card is a number; only numeric decks have an average. */
export function isNumericDeck(deck: Deck): boolean {
  return deck.cards.length > 0 && deck.cards.every((card) => NUMERIC_CARD.test(card));
}

export type CardError = "empty" | "too-long" | "duplicate" | "reserved" | "too-many";

/** Checks one value the member types into a custom deck that already holds `cards`. */
export function validateCustomCard(
  cards: readonly Card[],
  value: string,
): { ok: true; card: Card } | { ok: false; error: CardError } {
  const card = value.trim();
  if (card.length === 0) return { ok: false, error: "empty" };
  if (card.length > CUSTOM_CARD_MAX_LENGTH) return { ok: false, error: "too-long" };
  if (card === QUESTION_CARD) return { ok: false, error: "reserved" };
  if (cards.includes(card)) return { ok: false, error: "duplicate" };
  if (cards.length >= CUSTOM_DECK_MAX_CARDS) return { ok: false, error: "too-many" };
  return { ok: true, card };
}

export type DeckError = "too-few" | "too-many" | "invalid-card";

export function validateDeck(deck: Deck): DeckError | null {
  if (deck.cards.length < CUSTOM_DECK_MIN_CARDS) return "too-few";
  if (deck.cards.length > CUSTOM_DECK_MAX_CARDS) return "too-many";
  for (const [index, card] of deck.cards.entries()) {
    const check = validateCustomCard(deck.cards.slice(0, index), card);
    if (!check.ok || check.card !== card) return "invalid-card";
  }
  return null;
}

// #endregion

// #region State

export type ItemStatus = "pending" | "voting" | "revealed" | "estimated" | "skipped";
export type SettledStatus = "pending" | "estimated" | "skipped";

export interface Item {
  id: string;
  title: string;
  description: string | null;
  status: ItemStatus;
  /** Set only while the status is `estimated`. */
  estimate: Card | null;
  /** While the item is `voting` or `revealed`: the state it returns to when the vote is interrupted. */
  before: { status: SettledStatus; estimate: Card | null } | null;
}

export type Role = "voter" | "observer";

export interface Participant {
  userId: string;
  role: Role;
}

export type SessionStatus = "open" | "completed";

export interface Session {
  id: string;
  title: string;
  deck: Deck;
  moderatorId: string;
  status: SessionStatus;
  createdAt: string;
  endedAt: string | null;
  participants: Participant[];
  items: Item[];
  activeItemId: string | null;
  /** Votes on the active item only, by user id. */
  votes: Record<string, Card>;
}

export interface RoomState {
  /** Newest first. */
  sessions: Session[];
}

export function emptyRoomState(): RoomState {
  return { sessions: [] };
}

// #endregion

// #region Summaries

export interface DistributionEntry {
  card: Card;
  count: number;
  voterIds: string[];
}

export interface VoteSummary {
  /** Cards with at least one vote, in deck order. */
  distribution: DistributionEntry[];
  /** The regular cards with the most votes; several on a tie, none when only "?" or coffee was voted. */
  mostVoted: Card[];
  /** Mean of the numeric votes to one decimal, for a numeric deck with numeric votes; otherwise null. */
  average: number | null;
  voteCount: number;
}

export function summarize(deck: Deck, votes: Readonly<Record<string, Card>>): VoteSummary {
  const entries = Object.entries(votes);
  const distribution: DistributionEntry[] = [];
  for (const card of deckCards(deck)) {
    const voterIds = entries.filter(([, vote]) => vote === card).map(([userId]) => userId);
    if (voterIds.length > 0) distribution.push({ card, count: voterIds.length, voterIds });
  }

  const regular = distribution.filter((entry) => !isSpecialCard(entry.card));
  const top = Math.max(0, ...regular.map((entry) => entry.count));
  const mostVoted =
    top > 0 ? regular.filter((entry) => entry.count === top).map((entry) => entry.card) : [];

  let average: number | null = null;
  if (isNumericDeck(deck)) {
    const numbers = entries
      .map(([, vote]) => vote)
      .filter((vote) => !isSpecialCard(vote) && NUMERIC_CARD.test(vote));
    if (numbers.length > 0) {
      const mean = numbers.reduce((sum, vote) => sum + Number(vote), 0) / numbers.length;
      average = Math.round(mean * 10) / 10;
    }
  }

  return { distribution, mostVoted, average, voteCount: entries.length };
}

export interface SessionTotals {
  itemCount: number;
  estimatedCount: number;
  /** Sum of the estimates for a numeric deck; null otherwise. */
  total: number | null;
}

export function sessionTotals(session: Session): SessionTotals {
  const estimated = session.items.filter(
    (item) => item.status === "estimated" && item.estimate !== null,
  );
  const total = isNumericDeck(session.deck)
    ? estimated.reduce((sum, item) => sum + Number(item.estimate), 0)
    : null;
  return { itemCount: session.items.length, estimatedCount: estimated.length, total };
}

// #endregion

// #region Actions

export type Action =
  | { type: "createSession"; id: string; title: string; deck: Deck; now: string }
  | { type: "endSession"; sessionId: string; now: string }
  | { type: "join"; sessionId: string }
  | { type: "leave"; sessionId: string }
  | { type: "setRole"; sessionId: string; userId: string; role: Role }
  | { type: "addItem"; sessionId: string; id: string; title: string; description: string | null }
  | {
      type: "editItem";
      sessionId: string;
      itemId: string;
      title: string;
      description: string | null;
    }
  | { type: "deleteItem"; sessionId: string; itemId: string }
  | { type: "startVote"; sessionId: string; itemId: string }
  | { type: "castVote"; sessionId: string; card: Card | null }
  | { type: "reveal"; sessionId: string }
  | { type: "revote"; sessionId: string }
  | { type: "saveEstimate"; sessionId: string; card: Card }
  | { type: "skip"; sessionId: string };

export type ModelError =
  | "session-not-found"
  | "session-exists"
  | "item-not-found"
  | "item-exists"
  | "not-moderator"
  | "not-allowed"
  | "not-open"
  | "not-participant"
  | "already-joined"
  | "moderator-cannot-leave"
  | "not-voter"
  | "invalid-title"
  | "invalid-description"
  | "invalid-deck"
  | "item-active"
  | "not-voting"
  | "not-revealed"
  | "no-votes"
  | "invalid-card";

export type ReduceResult = { ok: true; state: RoomState } | { ok: false; error: ModelError };

type SessionResult = { ok: true; session: Session } | { ok: false; error: ModelError };

const fail = (error: ModelError): { ok: false; error: ModelError } => ({ ok: false, error });

function cleanTitle(title: string, max: number): string | null {
  const trimmed = title.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

function cleanDescription(
  description: string | null,
): { ok: true; value: string | null } | { ok: false } {
  const trimmed = description?.trim() ?? "";
  if (trimmed.length > ITEM_DESCRIPTION_MAX_LENGTH) return { ok: false };
  return { ok: true, value: trimmed.length > 0 ? trimmed : null };
}

function withoutVote(votes: Readonly<Record<string, Card>>, userId: string): Record<string, Card> {
  const next = { ...votes };
  delete next[userId];
  return next;
}

/** Returns the active item, if any, to the state it had before its vote and clears the votes. */
function settleActiveItem(session: Session): Session {
  if (session.activeItemId === null) return session;
  const items = session.items.map((item) =>
    item.id === session.activeItemId && item.before !== null
      ? { ...item, status: item.before.status, estimate: item.before.estimate, before: null }
      : item,
  );
  return { ...session, items, activeItemId: null, votes: {} };
}

function activeItem(session: Session): Item | null {
  return session.items.find((item) => item.id === session.activeItemId) ?? null;
}

/** A member who stops voting loses their vote only while it is hidden; revealed votes stay. */
function dropHiddenVote(session: Session, userId: string): Record<string, Card> {
  return activeItem(session)?.status === "voting"
    ? withoutVote(session.votes, userId)
    : session.votes;
}

function finishActiveItem(
  session: Session,
  status: "estimated" | "skipped",
  estimate: Card | null,
): Session {
  const items = session.items.map((item) =>
    item.id === session.activeItemId ? { ...item, status, estimate, before: null } : item,
  );
  return { ...session, items, activeItemId: null, votes: {} };
}

function reduceSession(
  session: Session,
  actorId: string,
  action: Exclude<Action, { type: "createSession" }>,
): SessionResult {
  if (session.status !== "open") return fail("not-open");
  const isModerator = session.moderatorId === actorId;
  const actor = session.participants.find((participant) => participant.userId === actorId);

  switch (action.type) {
    case "endSession": {
      if (!isModerator) return fail("not-moderator");
      return {
        ok: true,
        session: { ...settleActiveItem(session), status: "completed", endedAt: action.now },
      };
    }

    case "join": {
      if (actor) return fail("already-joined");
      return {
        ok: true,
        session: {
          ...session,
          participants: [...session.participants, { userId: actorId, role: "voter" }],
        },
      };
    }

    case "leave": {
      if (!actor) return fail("not-participant");
      if (isModerator) return fail("moderator-cannot-leave");
      return {
        ok: true,
        session: {
          ...session,
          participants: session.participants.filter(
            (participant) => participant.userId !== actorId,
          ),
          votes: dropHiddenVote(session, actorId),
        },
      };
    }

    case "setRole": {
      if (action.userId !== actorId && !isModerator) return fail("not-allowed");
      const target = session.participants.find(
        (participant) => participant.userId === action.userId,
      );
      if (!target) return fail("not-participant");
      return {
        ok: true,
        session: {
          ...session,
          participants: session.participants.map((participant) =>
            participant.userId === action.userId
              ? { ...participant, role: action.role }
              : participant,
          ),
          votes:
            action.role === "observer" ? dropHiddenVote(session, action.userId) : session.votes,
        },
      };
    }

    case "addItem": {
      if (!isModerator) return fail("not-moderator");
      if (session.items.some((item) => item.id === action.id)) return fail("item-exists");
      const title = cleanTitle(action.title, ITEM_TITLE_MAX_LENGTH);
      if (title === null) return fail("invalid-title");
      const description = cleanDescription(action.description);
      if (!description.ok) return fail("invalid-description");
      const item: Item = {
        id: action.id,
        title,
        description: description.value,
        status: "pending",
        estimate: null,
        before: null,
      };
      return { ok: true, session: { ...session, items: [...session.items, item] } };
    }

    case "editItem": {
      if (!isModerator) return fail("not-moderator");
      if (!session.items.some((item) => item.id === action.itemId)) return fail("item-not-found");
      const title = cleanTitle(action.title, ITEM_TITLE_MAX_LENGTH);
      if (title === null) return fail("invalid-title");
      const description = cleanDescription(action.description);
      if (!description.ok) return fail("invalid-description");
      return {
        ok: true,
        session: {
          ...session,
          items: session.items.map((item) =>
            item.id === action.itemId ? { ...item, title, description: description.value } : item,
          ),
        },
      };
    }

    case "deleteItem": {
      if (!isModerator) return fail("not-moderator");
      if (!session.items.some((item) => item.id === action.itemId)) return fail("item-not-found");
      if (session.activeItemId === action.itemId) return fail("item-active");
      return {
        ok: true,
        session: { ...session, items: session.items.filter((item) => item.id !== action.itemId) },
      };
    }

    case "startVote": {
      if (!isModerator) return fail("not-moderator");
      if (!session.items.some((item) => item.id === action.itemId)) return fail("item-not-found");
      if (session.activeItemId === action.itemId) return fail("item-active");
      const settled = settleActiveItem(session);
      const items = settled.items.map((item): Item => {
        if (item.id !== action.itemId) return item;
        const status: SettledStatus =
          item.status === "estimated" || item.status === "skipped" ? item.status : "pending";
        return {
          ...item,
          status: "voting",
          estimate: null,
          before: { status, estimate: item.estimate },
        };
      });
      return { ok: true, session: { ...settled, items, activeItemId: action.itemId, votes: {} } };
    }

    case "castVote": {
      if (activeItem(session)?.status !== "voting") return fail("not-voting");
      if (actor?.role !== "voter") return fail("not-voter");
      if (action.card === null)
        return { ok: true, session: { ...session, votes: withoutVote(session.votes, actorId) } };
      if (!deckCards(session.deck).includes(action.card)) return fail("invalid-card");
      return {
        ok: true,
        session: { ...session, votes: { ...session.votes, [actorId]: action.card } },
      };
    }

    case "reveal": {
      if (!isModerator) return fail("not-moderator");
      if (activeItem(session)?.status !== "voting") return fail("not-voting");
      if (Object.keys(session.votes).length === 0) return fail("no-votes");
      return {
        ok: true,
        session: {
          ...session,
          items: session.items.map((item) =>
            item.id === session.activeItemId ? { ...item, status: "revealed" } : item,
          ),
        },
      };
    }

    case "revote": {
      if (!isModerator) return fail("not-moderator");
      if (activeItem(session)?.status !== "revealed") return fail("not-revealed");
      return {
        ok: true,
        session: {
          ...session,
          items: session.items.map((item) =>
            item.id === session.activeItemId ? { ...item, status: "voting" } : item,
          ),
          votes: {},
        },
      };
    }

    case "saveEstimate": {
      if (!isModerator) return fail("not-moderator");
      if (activeItem(session)?.status !== "revealed") return fail("not-revealed");
      if (!session.deck.cards.includes(action.card)) return fail("invalid-card");
      return { ok: true, session: finishActiveItem(session, "estimated", action.card) };
    }

    case "skip": {
      if (!isModerator) return fail("not-moderator");
      const status = activeItem(session)?.status;
      if (status !== "voting" && status !== "revealed") return fail("not-voting");
      return { ok: true, session: finishActiveItem(session, "skipped", null) };
    }
  }
}

/** Applies one member's action to a room's state. */
export function reduce(state: RoomState, actorId: string, action: Action): ReduceResult {
  if (action.type === "createSession") {
    if (state.sessions.some((session) => session.id === action.id)) return fail("session-exists");
    const title = cleanTitle(action.title, SESSION_TITLE_MAX_LENGTH);
    if (title === null) return fail("invalid-title");
    if (validateDeck(action.deck) !== null) return fail("invalid-deck");
    const session: Session = {
      id: action.id,
      title,
      deck: { ...action.deck, cards: [...action.deck.cards] },
      moderatorId: actorId,
      status: "open",
      createdAt: action.now,
      endedAt: null,
      participants: [{ userId: actorId, role: "voter" }],
      items: [],
      activeItemId: null,
      votes: {},
    };
    return { ok: true, state: { ...state, sessions: [session, ...state.sessions] } };
  }

  const current = state.sessions.find((session) => session.id === action.sessionId);
  if (!current) return fail("session-not-found");
  const result = reduceSession(current, actorId, action);
  if (!result.ok) return result;
  return {
    ok: true,
    state: {
      ...state,
      sessions: state.sessions.map((session) =>
        session.id === current.id ? result.session : session,
      ),
    },
  };
}

// #endregion

// #region Views

export interface SessionView {
  /** The session without its raw votes. */
  session: Omit<Session, "votes">;
  activeItem: Item | null;
  viewer: { participant: Participant | null; isModerator: boolean };
  /** Voters who have voted on the active item. */
  votedIds: string[];
  /** The viewer's own vote on the active item. */
  myVote: Card | null;
  /** Every vote on the active item, only once it is revealed. */
  revealedVotes: Readonly<Record<string, Card>> | null;
}

/**
 * What one member may see of a session. While the active item is in voting, other members'
 * vote values are left out; this is the shape the server will send each member.
 */
export function viewSession(session: Session, viewerId: string): SessionView {
  const { votes, ...rest } = session;
  const item = activeItem(session);
  return {
    session: rest,
    activeItem: item,
    viewer: {
      participant:
        session.participants.find((participant) => participant.userId === viewerId) ?? null,
      isModerator: session.moderatorId === viewerId,
    },
    votedIds: Object.keys(votes),
    myVote: votes[viewerId] ?? null,
    revealedVotes: item?.status === "revealed" ? { ...votes } : null,
  };
}

// #endregion
