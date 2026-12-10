/** Stored sessions, read and written with the Prisma Client. The rules stay in the model. */
import type { Card, Item, Session, SettledStatus } from "../shared/poker-model.js";
import type { Prisma, PrismaClient } from "./generated/prisma/client.js";
import type { SessionWrites } from "./session-changes.js";

export interface StoredSession {
  session: Session;
  roomId: string;
  revision: number;
  /** The highest item position, 0 without items. */
  lastPosition: number;
}

export interface SessionTx {
  /**
   * Raises the revision, which also locks the session until the transaction ends, so run it first.
   * Rejects with Prisma's `P2025` for an unknown session.
   */
  lock(sessionId: string): Promise<void>;
  load(sessionId: string): Promise<StoredSession | null>;
  write(sessionId: string, writes: SessionWrites): Promise<void>;
}

export interface SessionRepository {
  /** Runs one action's reads and writes; a rejection rolls all of them back. */
  transaction<T>(run: (tx: SessionTx) => Promise<T>): Promise<T>;
  find(sessionId: string): Promise<StoredSession | null>;
  /** The room's sessions, newest first. */
  list(roomId: string): Promise<StoredSession[]>;
  /** Stores a new session at revision 0. */
  create(roomId: string, session: Session): Promise<void>;
}

// #region Mapping

const lower = <T extends string>(value: T) => value.toLowerCase() as Lowercase<T>;
const upper = <T extends string>(value: T) => value.toUpperCase() as Uppercase<T>;

const INCLUDE = {
  participants: { orderBy: [{ joinedAt: "asc" }, { userId: "asc" }] },
  items: { orderBy: { position: "asc" } },
} satisfies Prisma.SessionInclude;

export type SessionRow = Prisma.SessionGetPayload<{ include: typeof INCLUDE }>;

export interface VoteRow {
  userId: string;
  card: string;
}

/** The item under vote or revealed; only its votes are part of the model's session. */
function activeRow(row: SessionRow) {
  return row.items.find((item) => item.status === "VOTING" || item.status === "REVEALED");
}

function toItem(row: SessionRow["items"][number]): Item {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: lower(row.status),
    estimate: row.estimate,
    before:
      row.beforeStatus === null
        ? null
        : { status: lower(row.beforeStatus) as SettledStatus, estimate: row.beforeEstimate },
  };
}

/** `votes` are the active item's rows. */
export function toStoredSession(row: SessionRow, votes: readonly VoteRow[]): StoredSession {
  const cards: Record<string, Card> = Object.fromEntries(
    votes.map((vote) => [vote.userId, vote.card]),
  );
  return {
    roomId: row.roomId,
    revision: row.revision,
    lastPosition: Math.max(0, ...row.items.map((item) => item.position)),
    session: {
      id: row.id,
      title: row.title,
      deck: {
        preset: lower(row.deckPreset),
        cards: row.deckCards,
        question: row.deckQuestion,
        coffee: row.deckCoffee,
      },
      moderatorId: row.moderatorId,
      status: lower(row.status),
      createdAt: row.createdAt.toISOString(),
      endedAt: row.endedAt?.toISOString() ?? null,
      participants: row.participants.map((p) => ({ userId: p.userId, role: lower(p.role) })),
      items: row.items.map(toItem),
      activeItemId: activeRow(row)?.id ?? null,
      votes: cards,
    },
  };
}

function itemData(item: Item) {
  return {
    title: item.title,
    description: item.description,
    status: upper(item.status),
    estimate: item.estimate,
    beforeStatus: item.before === null ? null : upper(item.before.status),
    beforeEstimate: item.before?.estimate ?? null,
  };
}

// #endregion

async function load(db: Prisma.TransactionClient, sessionId: string) {
  const row = await db.session.findUnique({ where: { id: sessionId }, include: INCLUDE });
  if (!row) return null;
  const active = activeRow(row);
  const votes = active
    ? await db.vote.findMany({ where: { itemId: active.id }, orderBy: { createdAt: "asc" } })
    : [];
  return toStoredSession(row, votes);
}

async function write(db: Prisma.TransactionClient, sessionId: string, writes: SessionWrites) {
  const { session, participants, items, votes } = writes;

  if (session.status !== undefined || session.endedAt !== undefined) {
    await db.session.update({
      where: { id: sessionId },
      data: {
        ...(session.status !== undefined && { status: upper(session.status) }),
        ...(session.endedAt !== undefined && {
          endedAt: session.endedAt === null ? null : new Date(session.endedAt),
        }),
      },
    });
  }

  if (participants.remove.length > 0) {
    await db.participant.deleteMany({ where: { sessionId, userId: { in: participants.remove } } });
  }
  if (participants.insert.length > 0) {
    // Set here, not by the database: after the lock, join order follows the order of the actions.
    const joinedAt = new Date();
    await db.participant.createMany({
      data: participants.insert.map((p) => ({
        sessionId,
        userId: p.userId,
        role: upper(p.role),
        joinedAt,
      })),
    });
  }
  for (const p of participants.update) {
    await db.participant.update({
      where: { sessionId_userId: { sessionId, userId: p.userId } },
      data: { role: upper(p.role) },
    });
  }

  if (items.remove.length > 0) {
    await db.item.deleteMany({ where: { sessionId, id: { in: items.remove } } });
  }
  if (items.insert.length > 0) {
    await db.item.createMany({
      data: items.insert.map((item) => ({
        id: item.id,
        sessionId,
        position: item.position,
        ...itemData(item),
      })),
    });
  }
  for (const item of items.update) {
    await db.item.update({ where: { id: item.id }, data: itemData(item) });
  }

  if (votes.clear.length > 0) {
    await db.vote.deleteMany({ where: { itemId: { in: votes.clear } } });
  }
  for (const { itemId, userId } of votes.remove) {
    await db.vote.deleteMany({ where: { itemId, userId } });
  }
  for (const { itemId, userId, card } of votes.upsert) {
    await db.vote.upsert({
      where: { itemId_userId: { itemId, userId } },
      create: { itemId, userId, card },
      update: { card },
    });
  }
}

export function createSessionRepository(prisma: PrismaClient): SessionRepository {
  /** Several reads of one consistent state, so a view's revision matches its content. */
  const snapshot = <T>(read: (db: Prisma.TransactionClient) => Promise<T>) =>
    prisma.$transaction(read, { isolationLevel: "RepeatableRead" });

  return {
    transaction(run) {
      // Read committed: after waiting for the lock, the reads see what the other action stored.
      return prisma.$transaction(
        (db) =>
          run({
            async lock(sessionId) {
              await db.session.update({
                where: { id: sessionId },
                data: { revision: { increment: 1 } },
                select: { id: true },
              });
            },
            load: (sessionId) => load(db, sessionId),
            write: (sessionId, writes) => write(db, sessionId, writes),
          }),
        { isolationLevel: "ReadCommitted" },
      );
    },

    find(sessionId) {
      return snapshot((db) => load(db, sessionId));
    },

    list(roomId) {
      return snapshot(async (db) => {
        const rows = await db.session.findMany({
          where: { roomId },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          include: INCLUDE,
        });
        const activeIds = rows.flatMap((row) => activeRow(row)?.id ?? []);
        const votes = await db.vote.findMany({
          where: { itemId: { in: activeIds } },
          orderBy: { createdAt: "asc" },
        });
        return rows.map((row) => {
          const activeId = activeRow(row)?.id;
          return toStoredSession(
            row,
            votes.filter((vote) => vote.itemId === activeId),
          );
        });
      });
    },

    async create(roomId, session) {
      await prisma.session.create({
        data: {
          id: session.id,
          roomId,
          title: session.title,
          moderatorId: session.moderatorId,
          deckPreset: upper(session.deck.preset),
          deckCards: session.deck.cards,
          deckQuestion: session.deck.question,
          deckCoffee: session.deck.coffee,
          createdAt: new Date(session.createdAt),
          participants: {
            create: session.participants.map((p) => ({ userId: p.userId, role: upper(p.role) })),
          },
        },
      });
    },
  };
}
