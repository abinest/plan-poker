import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type SessionRow, toStoredSession } from "../src/server/session-repository.ts";

const AT = new Date("2026-12-10T10:00:00.000Z");

function item(
  id: string,
  position: number,
  fields: Partial<SessionRow["items"][number]> = {},
): SessionRow["items"][number] {
  return {
    id,
    sessionId: "s1",
    position,
    title: id,
    description: null,
    status: "PENDING",
    estimate: null,
    beforeStatus: null,
    beforeEstimate: null,
    createdAt: AT,
    ...fields,
  };
}

function row(items: SessionRow["items"]): SessionRow {
  return {
    id: "s1",
    roomId: "r1",
    title: "Sprint 42",
    moderatorId: "mod",
    status: "OPEN",
    deckPreset: "TSHIRT",
    deckCards: ["XS", "S"],
    deckQuestion: true,
    deckCoffee: false,
    revision: 7,
    createdAt: AT,
    endedAt: null,
    participants: [
      { sessionId: "s1", userId: "mod", role: "VOTER", joinedAt: AT },
      { sessionId: "s1", userId: "ana", role: "OBSERVER", joinedAt: AT },
    ],
    items,
  };
}

describe("rows as the model's session", () => {
  it("lowers the enums and keeps the order of participants and items", () => {
    const stored = toStoredSession(row([item("i1", 1), item("i2", 4)]), []);
    assert.deepEqual([stored.roomId, stored.revision, stored.lastPosition], ["r1", 7, 4]);
    assert.deepEqual(stored.session, {
      id: "s1",
      title: "Sprint 42",
      deck: { preset: "tshirt", cards: ["XS", "S"], question: true, coffee: false },
      moderatorId: "mod",
      status: "open",
      createdAt: "2026-12-10T10:00:00.000Z",
      endedAt: null,
      participants: [
        { userId: "mod", role: "voter" },
        { userId: "ana", role: "observer" },
      ],
      items: ["i1", "i2"].map((id) => ({
        id,
        title: id,
        description: null,
        status: "pending",
        estimate: null,
        before: null,
      })),
      activeItemId: null,
      votes: {},
    });
  });

  it("takes the item under vote as active, with its votes and what it returns to", () => {
    const voting = item("i2", 2, {
      status: "VOTING",
      beforeStatus: "ESTIMATED",
      beforeEstimate: "S",
    });
    const { session } = toStoredSession(row([item("i1", 1), voting]), [
      { userId: "ana", card: "XS" },
    ]);
    assert.equal(session.activeItemId, "i2");
    assert.deepEqual(session.votes, { ana: "XS" });
    assert.deepEqual(session.items[1]?.before, { status: "estimated", estimate: "S" });
  });

  it("keeps a revealed item active", () => {
    const { session } = toStoredSession(row([item("i1", 1, { status: "REVEALED" })]), []);
    assert.equal(session.activeItemId, "i1");
  });

  it("has position 0 without items", () => {
    assert.equal(toStoredSession(row([]), []).lastPosition, 0);
  });
});
