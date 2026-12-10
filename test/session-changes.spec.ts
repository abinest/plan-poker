import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type SessionActionType, sessionChanges } from "../src/server/session-changes.ts";
import type { SessionEventName, Users } from "../src/shared/poker-api.ts";
import {
  type Action,
  type Card,
  type Session,
  presetDeck,
  reduce,
  viewSession,
} from "../src/shared/poker-model.ts";
import { applyPatch } from "../src/shared/poker-sync.ts";

const MOD = "mod";
const ANA = "ana";
const BEN = "ben";
const CAN = "can";
const NOW = "2026-12-10T10:00:00.000Z";

const USERS: Users = { [CAN]: { name: "Can", email: "can@example.com", avatarUpdatedAt: null } };

type SessionAction = Exclude<Action, { type: "createSession" }>;

function created(): Session {
  const result = reduce({ sessions: [] }, MOD, {
    type: "createSession",
    id: "s1",
    title: "Sprint 42",
    deck: presetDeck("fibonacci"),
    now: NOW,
  });
  assert.ok(result.ok);
  const session = result.state.sessions[0];
  assert.ok(session);
  return session;
}

/**
 * A stored session: actions run through the model, and only the write plan reaches the vote rows,
 * in the order the plan states.
 */
class Stored {
  session = created();
  rows = new Map<string, Record<string, Card>>();
  lastPosition = 0;

  act(actor: string, action: SessionAction) {
    const result = reduce({ sessions: [this.session] }, actor, action);
    if (!result.ok) assert.fail(`${action.type} rejected: ${result.error}`);
    const after = result.state.sessions[0];
    assert.ok(after);
    const before = this.session;
    const changes = sessionChanges(action.type, before, after, {
      lastPosition: this.lastPosition,
      users: USERS,
    });

    const { items, votes } = changes.writes;
    for (const itemId of [...items.remove, ...votes.clear]) this.rows.delete(itemId);
    for (const { itemId, userId } of votes.remove) delete this.rows.get(itemId)?.[userId];
    for (const { itemId, userId, card } of votes.upsert) {
      this.rows.set(itemId, { ...this.rows.get(itemId), [userId]: card });
    }
    this.lastPosition = Math.max(this.lastPosition, ...items.insert.map((item) => item.position));
    this.session = after;

    if (after.activeItemId !== null) {
      assert.deepEqual(this.cards(after.activeItemId), after.votes, "rows match the active item");
    }
    return { ...changes, before, after };
  }

  cards(itemId: string): Record<string, Card> {
    return this.rows.get(itemId) ?? {};
  }
}

const add = (id: string): SessionAction => ({
  type: "addItem",
  sessionId: "s1",
  id,
  title: `Item ${id}`,
  description: null,
});
const start = (itemId: string): SessionAction => ({ type: "startVote", sessionId: "s1", itemId });
const cast = (card: Card | null): SessionAction => ({ type: "castVote", sessionId: "s1", card });
const observe = (userId: string): SessionAction => ({
  type: "setRole",
  sessionId: "s1",
  userId,
  role: "observer",
});
const reveal: SessionAction = { type: "reveal", sessionId: "s1" };
const skip: SessionAction = { type: "skip", sessionId: "s1" };
const revote: SessionAction = { type: "revote", sessionId: "s1" };
const end: SessionAction = { type: "endSession", sessionId: "s1", now: NOW };
const save = (card: Card): SessionAction => ({ type: "saveEstimate", sessionId: "s1", card });

/** MOD, ANA and BEN in a session with items i1 and i2. */
function setup(): Stored {
  const stored = new Stored();
  stored.act(ANA, { type: "join", sessionId: "s1" });
  stored.act(BEN, { type: "join", sessionId: "s1" });
  stored.act(MOD, add("i1"));
  stored.act(MOD, add("i2"));
  return stored;
}

/** `setup` with i1 in voting, ANA on 8 and BEN on 13. */
function voted(): Stored {
  const stored = setup();
  stored.act(MOD, start("i1"));
  stored.act(ANA, cast("8"));
  stored.act(BEN, cast("13"));
  return stored;
}

function revealed(): Stored {
  const stored = voted();
  stored.act(MOD, reveal);
  return stored;
}

const BOTH = { [ANA]: "8", [BEN]: "13" };

describe("revealed votes stay stored with their item", () => {
  it("keeps them when the estimate is saved", () => {
    const stored = revealed();
    stored.act(MOD, save("8"));
    assert.deepEqual(stored.cards("i1"), BOTH);
  });

  it("keeps them when the session ends", () => {
    const stored = revealed();
    stored.act(MOD, end);
    assert.deepEqual(stored.cards("i1"), BOTH);
  });

  it("keeps them when the item is skipped or another item is picked", () => {
    for (const action of [skip, start("i2")]) {
      const stored = revealed();
      stored.act(MOD, action);
      assert.deepEqual(stored.cards("i1"), BOTH);
    }
  });

  it("keeps them when a voter leaves or becomes an observer", () => {
    const stored = revealed();
    stored.act(ANA, { type: "leave", sessionId: "s1" });
    stored.act(BEN, observe(BEN));
    assert.deepEqual(stored.cards("i1"), BOTH);
  });
});

describe("votes that were never revealed are deleted", () => {
  it("deletes them when the item is skipped, interrupted or the session ends", () => {
    for (const action of [skip, start("i2"), end]) {
      const stored = voted();
      stored.act(MOD, action);
      assert.deepEqual(stored.cards("i1"), {});
    }
  });

  it("deletes the one taken back, or dropped by leaving or observing", () => {
    for (const [actor, action] of [
      [ANA, cast(null)],
      [ANA, { type: "leave", sessionId: "s1" }],
      [ANA, observe(ANA)],
    ] as [string, SessionAction][]) {
      const stored = voted();
      stored.act(actor, action);
      assert.deepEqual(stored.cards("i1"), { [BEN]: "13" });
    }
  });

  it("keeps one row per voter when a card changes", () => {
    const stored = voted();
    const { writes } = stored.act(ANA, cast("5"));
    assert.deepEqual(writes.votes.upsert, [{ itemId: "i1", userId: ANA, card: "5" }]);
    assert.deepEqual(stored.cards("i1"), { [ANA]: "5", [BEN]: "13" });
  });
});

describe("voting an item again replaces its stored votes", () => {
  it("deletes an estimated item's votes, also when that vote is interrupted", () => {
    const stored = revealed();
    stored.act(MOD, save("8"));
    stored.act(MOD, start("i1"));
    assert.deepEqual(stored.cards("i1"), {});

    stored.act(MOD, start("i2"));
    assert.equal(stored.session.items[0]?.estimate, "8");
    assert.deepEqual(stored.cards("i1"), {});
  });

  it("deletes a revealed item's votes on revote", () => {
    const stored = revealed();
    stored.act(MOD, revote);
    assert.deepEqual(stored.cards("i1"), {});
  });
});

describe("row writes", () => {
  it("positions a new item after every position in the session", () => {
    const stored = setup();
    stored.act(MOD, add("i3"));
    stored.act(MOD, { type: "deleteItem", sessionId: "s1", itemId: "i2" });
    const { writes } = stored.act(MOD, add("i4"));
    assert.equal(writes.items.insert[0]?.position, 4);
  });

  it("writes only what an action changed", () => {
    const { writes } = setup().act(MOD, end);
    assert.deepEqual(writes.session, { status: "completed", endedAt: NOW });
    assert.deepEqual(writes.participants, { insert: [], update: [], remove: [] });
    assert.deepEqual(writes.items, { insert: [], update: [], remove: [] });
    assert.deepEqual(writes.votes, { clear: [], remove: [], upsert: [] });
  });
});

/** Every action once, in an order the model accepts, with the event and patch fields it gives. */
const WALK: [string, SessionAction, SessionEventName, string[]][] = [
  [CAN, { type: "join", sessionId: "s1" }, "participant.joined", ["participants", "users"]],
  [MOD, add("i3"), "item.added", ["items"]],
  [
    MOD,
    { type: "editItem", sessionId: "s1", itemId: "i3", title: "Search", description: null },
    "item.edited",
    ["items"],
  ],
  [MOD, { type: "deleteItem", sessionId: "s1", itemId: "i3" }, "item.deleted", ["items"]],
  [MOD, start("i1"), "vote.started", ["items", "session", "vote"]],
  [ANA, cast("8"), "vote.cast", ["vote"]],
  [ANA, cast("21"), "vote.cast", ["vote"]],
  [CAN, cast("13"), "vote.cast", ["vote"]],
  [MOD, observe(CAN), "participant.role-changed", ["participants", "vote"]],
  [MOD, reveal, "vote.revealed", ["items", "vote"]],
  [MOD, revote, "vote.restarted", ["items", "vote"]],
  [ANA, cast("8"), "vote.cast", ["vote"]],
  [MOD, reveal, "vote.revealed", ["items", "vote"]],
  [MOD, save("8"), "item.estimated", ["items", "session", "vote"]],
  [MOD, start("i2"), "vote.started", ["items", "session", "vote"]],
  [ANA, cast("5"), "vote.cast", ["vote"]],
  [ANA, { type: "leave", sessionId: "s1" }, "participant.left", ["participants", "vote"]],
  [MOD, skip, "item.skipped", ["items", "session", "vote"]],
  [MOD, end, "session.ended", ["session"]],
];

describe("events", () => {
  it("names each action's event and patches only what changed", () => {
    const stored = setup();
    const seen = new Set<SessionActionType>(["join", "addItem"]);
    for (const [actor, action, name, fields] of WALK) {
      const { event } = stored.act(actor, action);
      seen.add(action.type);
      assert.equal(event.name, name);
      assert.deepEqual(Object.keys(event.patch).sort(), fields, name);
    }
    assert.equal(seen.size, 13, "every session action is covered");
  });

  it("carries the profile of a joining member", () => {
    const { event } = setup().act(CAN, { type: "join", sessionId: "s1" });
    assert.deepEqual(event.patch.users, USERS);
  });

  it("holds no card while the item is in voting", () => {
    const stored = setup();
    for (const [actor, action] of WALK) {
      const { event, after } = stored.act(actor, action);
      if (after.items.find((item) => item.id === after.activeItemId)?.status !== "voting") continue;
      assert.equal(event.patch.vote?.revealedVotes ?? null, null);
      for (const card of Object.values(after.votes)) {
        assert.ok(!JSON.stringify(event.patch).includes(`"${card}"`), `${action.type}: ${card}`);
      }
    }
  });

  it("brings a watching screen to what the server would answer", () => {
    const stored = setup();
    let screen = { ...viewSession(stored.session, MOD), revision: 0, users: {} };
    let watcher = MOD;
    for (const [actor, action] of WALK) {
      // Watch as someone else when the watcher acts: their own screen reloads instead.
      if (actor === watcher) {
        watcher = actor === MOD ? BEN : MOD;
        screen = { ...viewSession(stored.session, watcher), revision: screen.revision, users: {} };
      }
      const { event, after } = stored.act(actor, action);
      screen = applyPatch(screen, screen.revision + 1, event.patch, watcher);
      const { revision: _revision, users: _users, ...shown } = screen;
      assert.deepEqual(shown, viewSession(after, watcher), action.type);
    }
  });
});
