import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  type Action,
  type Card,
  type Deck,
  type ReduceResult,
  type RoomState,
  type Session,
  deckCards,
  emptyRoomState,
  isNumericDeck,
  presetDeck,
  reduce,
  sessionTotals,
  summarize,
  validateCustomCard,
  validateDeck,
  viewSession,
} from "../src/shared/poker-model.ts";

const MOD = "mod";
const ANA = "ana";
const BEN = "ben";
const CAN = "can";
const NOW = "2026-12-10T10:00:00.000Z";

function ok(result: ReduceResult): RoomState {
  if (!result.ok) assert.fail(`expected ok, got ${result.error}`);
  return result.state;
}

function err(result: ReduceResult): string {
  if (result.ok) assert.fail("expected an error");
  return result.error;
}

/** Applies actions in order, each as [actor, action]; fails on the first error. */
function run(state: RoomState, steps: [string, Action][]): RoomState {
  return steps.reduce((current, [actor, action]) => ok(reduce(current, actor, action)), state);
}

function session(state: RoomState, id = "s1"): Session {
  const found = state.sessions.find((candidate) => candidate.id === id);
  assert.ok(found, `session ${id} exists`);
  return found;
}

function item(state: RoomState, itemId: string) {
  const found = session(state).items.find((candidate) => candidate.id === itemId);
  assert.ok(found, `item ${itemId} exists`);
  return found;
}

const fib = presetDeck("fibonacci");
const tshirt = presetDeck("tshirt");

/** An open Fibonacci session s1 by MOD with voters ANA and BEN and pending items i1, i2, i3. */
function setup(deck: Deck = fib): RoomState {
  return run(emptyRoomState(), [
    [MOD, { type: "createSession", id: "s1", title: "Sprint 42", deck, now: NOW }],
    [ANA, { type: "join", sessionId: "s1" }],
    [BEN, { type: "join", sessionId: "s1" }],
    [MOD, { type: "addItem", sessionId: "s1", id: "i1", title: "Login page", description: null }],
    [
      MOD,
      {
        type: "addItem",
        sessionId: "s1",
        id: "i2",
        title: "Password reset",
        description: "Link valid 30 min",
      },
    ],
    [
      MOD,
      { type: "addItem", sessionId: "s1", id: "i3", title: "Profile photo", description: null },
    ],
  ]);
}

function vote(state: RoomState, votes: [string, Card][]): RoomState {
  return run(
    state,
    votes.map(([actor, card]): [string, Action] => [
      actor,
      { type: "castVote", sessionId: "s1", card },
    ]),
  );
}

describe("decks", () => {
  it("offers the Fibonacci and T-shirt presets with ? and coffee on by default", () => {
    assert.deepEqual(fib.cards, ["0", "1", "2", "3", "5", "8", "13", "21"]);
    assert.deepEqual(tshirt.cards, ["XS", "S", "M", "L", "XL"]);
    assert.equal(fib.question, true);
    assert.equal(fib.coffee, true);
  });

  it("lists the special cards after the regular ones only when they are on", () => {
    assert.deepEqual(deckCards(presetDeck("tshirt", { coffee: false })), [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "?",
    ]);
    assert.deepEqual(deckCards(presetDeck("tshirt", { question: false, coffee: false })), [
      "XS",
      "S",
      "M",
      "L",
      "XL",
    ]);
    assert.deepEqual(deckCards(fib).slice(-2), ["?", "coffee"]);
  });

  it("knows numeric decks", () => {
    assert.equal(isNumericDeck(fib), true);
    assert.equal(isNumericDeck(tshirt), false);
    assert.equal(
      isNumericDeck({ preset: "custom", cards: ["0.5", "1", "2"], question: false, coffee: false }),
      true,
    );
    assert.equal(
      isNumericDeck({ preset: "custom", cards: ["1", "XL"], question: false, coffee: false }),
      false,
    );
  });

  it("validates custom card values", () => {
    assert.deepEqual(validateCustomCard([], " 16 "), { ok: true, card: "16" });
    assert.deepEqual(validateCustomCard([], "   "), { ok: false, error: "empty" });
    assert.deepEqual(validateCustomCard([], "12345"), { ok: false, error: "too-long" });
    assert.deepEqual(validateCustomCard([], "?"), { ok: false, error: "reserved" });
    assert.deepEqual(validateCustomCard(["1", "2"], "2"), { ok: false, error: "duplicate" });
    const twenty = Array.from({ length: 20 }, (_, index) => String(index));
    assert.deepEqual(validateCustomCard(twenty, "99"), { ok: false, error: "too-many" });
  });

  it("validates a custom deck", () => {
    const custom = (cards: string[]): Deck => ({
      preset: "custom",
      cards,
      question: true,
      coffee: true,
    });
    assert.equal(validateDeck(custom(["1", "2", "4", "8", "16"])), null);
    assert.equal(validateDeck(custom(["1"])), "too-few");
    assert.equal(
      validateDeck(custom(Array.from({ length: 21 }, (_, index) => String(index)))),
      "too-many",
    );
    assert.equal(validateDeck(custom(["1", "1"])), "invalid-card");
    assert.equal(validateDeck(custom(["1", "12345"])), "invalid-card");
    assert.equal(validateDeck(custom(["1", "?"])), "invalid-card");
    assert.equal(validateDeck(custom(["1", " 2"])), "invalid-card");
    assert.equal(validateDeck(fib), null);
    assert.equal(validateDeck(tshirt), null);
  });
});

describe("summaries", () => {
  it("lists the distribution in deck order with voters", () => {
    const summary = summarize(fib, { [ANA]: "8", [BEN]: "5", [CAN]: "?", [MOD]: "5" });
    assert.deepEqual(summary.distribution, [
      { card: "5", count: 2, voterIds: [BEN, MOD] },
      { card: "8", count: 1, voterIds: [ANA] },
      { card: "?", count: 1, voterIds: [CAN] },
    ]);
    assert.equal(summary.voteCount, 4);
  });

  it("shows most voted and the average for a numeric deck, ignoring ? and coffee", () => {
    const summary = summarize(fib, { a: "3", b: "5", c: "5", d: "coffee" });
    assert.deepEqual(summary.mostVoted, ["5"]);
    assert.equal(summary.average, 4.3);
  });

  it("shows no average for a non-numeric deck", () => {
    const summary = summarize(tshirt, { a: "M", b: "M", c: "L" });
    assert.deepEqual(summary.mostVoted, ["M"]);
    assert.equal(summary.average, null);
  });

  it("shows every tied card as most voted", () => {
    assert.deepEqual(summarize(fib, { a: "3", b: "3", c: "5", d: "5" }).mostVoted, ["3", "5"]);
  });

  it("shows neither most voted nor average when only special cards were voted", () => {
    const summary = summarize(fib, { a: "?", b: "coffee" });
    assert.deepEqual(summary.mostVoted, []);
    assert.equal(summary.average, null);
  });

  it("totals the estimates of a numeric session", () => {
    let state = setup();
    state = run(state, [
      [
        MOD,
        { type: "addItem", sessionId: "s1", id: "i4", title: "Notifications", description: null },
      ],
    ]);
    for (const [itemId, card] of [
      ["i1", "3"],
      ["i2", "5"],
      ["i3", "8"],
    ] as const) {
      state = run(state, [[MOD, { type: "startVote", sessionId: "s1", itemId }]]);
      state = vote(state, [[ANA, card]]);
      state = run(state, [
        [MOD, { type: "reveal", sessionId: "s1" }],
        [MOD, { type: "saveEstimate", sessionId: "s1", card }],
      ]);
    }
    state = run(state, [
      [MOD, { type: "startVote", sessionId: "s1", itemId: "i4" }],
      [MOD, { type: "skip", sessionId: "s1" }],
    ]);
    assert.deepEqual(sessionTotals(session(state)), { itemCount: 4, estimatedCount: 3, total: 16 });
  });

  it("has no total for a non-numeric session", () => {
    let state = setup(tshirt);
    state = run(state, [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [[ANA, "M"]]);
    state = run(state, [
      [MOD, { type: "reveal", sessionId: "s1" }],
      [MOD, { type: "saveEstimate", sessionId: "s1", card: "M" }],
    ]);
    assert.deepEqual(sessionTotals(session(state)), {
      itemCount: 3,
      estimatedCount: 1,
      total: null,
    });
  });
});

describe("sessions and participants", () => {
  it("makes the creator the moderator and a voter of a new open session, newest first", () => {
    let state = run(emptyRoomState(), [
      [MOD, { type: "createSession", id: "s1", title: "  Sprint 41 ", deck: fib, now: NOW }],
    ]);
    state = run(state, [
      [ANA, { type: "createSession", id: "s2", title: "Sprint 42", deck: tshirt, now: NOW }],
    ]);
    assert.deepEqual(
      state.sessions.map((candidate) => candidate.id),
      ["s2", "s1"],
    );
    const first = session(state, "s1");
    assert.equal(first.title, "Sprint 41");
    assert.equal(first.moderatorId, MOD);
    assert.equal(first.status, "open");
    assert.deepEqual(first.participants, [{ userId: MOD, role: "voter" }]);
    assert.deepEqual(first.items, []);
  });

  it("rejects a blank or too long title and an invalid deck", () => {
    const create = (title: string, deck: Deck = fib) =>
      reduce(emptyRoomState(), MOD, { type: "createSession", id: "s1", title, deck, now: NOW });
    assert.equal(err(create("   ")), "invalid-title");
    assert.equal(err(create("x".repeat(81))), "invalid-title");
    assert.equal(
      err(create("ok", { preset: "custom", cards: ["1"], question: true, coffee: true })),
      "invalid-deck",
    );
  });

  it("lets a member join during a vote as a voter who can vote", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = run(state, [[CAN, { type: "join", sessionId: "s1" }]]);
    assert.deepEqual(session(state).participants.at(-1), { userId: CAN, role: "voter" });
    state = vote(state, [[CAN, "8"]]);
    assert.equal(session(state).votes[CAN], "8");
    assert.equal(err(reduce(state, CAN, { type: "join", sessionId: "s1" })), "already-joined");
  });

  it("drops the vote of a voter who leaves, and keeps the moderator in", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [[ANA, "5"]]);
    state = run(state, [[ANA, { type: "leave", sessionId: "s1" }]]);
    assert.equal(
      session(state).participants.some((participant) => participant.userId === ANA),
      false,
    );
    assert.equal(session(state).votes[ANA], undefined);
    assert.equal(
      err(reduce(state, MOD, { type: "leave", sessionId: "s1" })),
      "moderator-cannot-leave",
    );
    assert.equal(err(reduce(state, CAN, { type: "leave", sessionId: "s1" })), "not-participant");
  });

  it("drops the vote of a voter who becomes an observer, and observers cannot vote", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [[ANA, "5"]]);
    state = run(state, [
      [ANA, { type: "setRole", sessionId: "s1", userId: ANA, role: "observer" }],
    ]);
    assert.equal(session(state).votes[ANA], undefined);
    assert.equal(
      err(reduce(state, ANA, { type: "castVote", sessionId: "s1", card: "3" })),
      "not-voter",
    );
    state = run(state, [[ANA, { type: "setRole", sessionId: "s1", userId: ANA, role: "voter" }]]);
    state = vote(state, [[ANA, "3"]]);
    assert.equal(session(state).votes[ANA], "3");
  });

  it("keeps a revealed vote when the voter leaves or becomes an observer", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [
      [ANA, "5"],
      [BEN, "8"],
    ]);
    state = run(state, [
      [MOD, { type: "reveal", sessionId: "s1" }],
      [ANA, { type: "leave", sessionId: "s1" }],
      [BEN, { type: "setRole", sessionId: "s1", userId: BEN, role: "observer" }],
    ]);
    assert.deepEqual(viewSession(session(state), MOD).revealedVotes, { [ANA]: "5", [BEN]: "8" });
    assert.deepEqual(
      summarize(fib, session(state).votes).distribution.map((entry) => [entry.card, entry.count]),
      [
        ["5", 1],
        ["8", 1],
      ],
    );
  });

  it("lets the moderator set any role, and the participant switch back on their own", () => {
    let state = run(setup(), [
      [MOD, { type: "setRole", sessionId: "s1", userId: BEN, role: "observer" }],
    ]);
    assert.equal(
      session(state).participants.find((participant) => participant.userId === BEN)?.role,
      "observer",
    );
    state = run(state, [[BEN, { type: "setRole", sessionId: "s1", userId: BEN, role: "voter" }]]);
    assert.equal(
      session(state).participants.find((participant) => participant.userId === BEN)?.role,
      "voter",
    );
    assert.equal(
      err(reduce(state, ANA, { type: "setRole", sessionId: "s1", userId: BEN, role: "observer" })),
      "not-allowed",
    );
    assert.equal(
      err(reduce(state, MOD, { type: "setRole", sessionId: "s1", userId: CAN, role: "observer" })),
      "not-participant",
    );
  });

  it("keeps moderator rights when the moderator observes", () => {
    const state = run(setup(), [
      [MOD, { type: "setRole", sessionId: "s1", userId: MOD, role: "observer" }],
      [MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }],
    ]);
    assert.equal(session(state).activeItemId, "i1");
  });

  it("completes a session only through its moderator and then refuses every action", () => {
    const state = setup();
    assert.equal(
      err(reduce(state, ANA, { type: "endSession", sessionId: "s1", now: NOW })),
      "not-moderator",
    );
    const ended = run(state, [
      [MOD, { type: "endSession", sessionId: "s1", now: "2026-12-10T11:00:00.000Z" }],
    ]);
    assert.equal(session(ended).status, "completed");
    assert.equal(session(ended).endedAt, "2026-12-10T11:00:00.000Z");
    const actions: [string, Action][] = [
      [CAN, { type: "join", sessionId: "s1" }],
      [ANA, { type: "leave", sessionId: "s1" }],
      [ANA, { type: "setRole", sessionId: "s1", userId: ANA, role: "observer" }],
      [MOD, { type: "addItem", sessionId: "s1", id: "i9", title: "Late", description: null }],
      [MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }],
      [MOD, { type: "endSession", sessionId: "s1", now: NOW }],
    ];
    for (const [actor, action] of actions)
      assert.equal(err(reduce(ended, actor, action)), "not-open");
  });

  it("returns an item being voted to its state when the session ends", () => {
    const state = run(setup(), [
      [MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }],
      [MOD, { type: "endSession", sessionId: "s1", now: NOW }],
    ]);
    assert.equal(item(state, "i1").status, "pending");
    assert.equal(session(state).activeItemId, null);
  });

  it("reports an unknown session", () => {
    assert.equal(
      err(reduce(emptyRoomState(), MOD, { type: "join", sessionId: "nope" })),
      "session-not-found",
    );
  });
});

describe("items and voting", () => {
  it("adds, edits and deletes items as the moderator only, within the limits", () => {
    let state = setup();
    assert.deepEqual(item(state, "i2"), {
      id: "i2",
      title: "Password reset",
      description: "Link valid 30 min",
      status: "pending",
      estimate: null,
      before: null,
    });
    const add = (actor: string, title: string, description: string | null = null) =>
      reduce(state, actor, { type: "addItem", sessionId: "s1", id: "i9", title, description });
    assert.equal(err(add(ANA, "Mine")), "not-moderator");
    assert.equal(err(add(MOD, "  ")), "invalid-title");
    assert.equal(err(add(MOD, "x".repeat(121))), "invalid-title");
    assert.equal(err(add(MOD, "ok", "x".repeat(1001))), "invalid-description");

    state = run(state, [
      [
        MOD,
        {
          type: "editItem",
          sessionId: "s1",
          itemId: "i1",
          title: "Login screen",
          description: "  ",
        },
      ],
      [MOD, { type: "deleteItem", sessionId: "s1", itemId: "i3" }],
    ]);
    assert.equal(item(state, "i1").title, "Login screen");
    assert.equal(item(state, "i1").description, null);
    assert.deepEqual(
      session(state).items.map((candidate) => candidate.id),
      ["i1", "i2"],
    );
    assert.equal(
      err(reduce(state, ANA, { type: "deleteItem", sessionId: "s1", itemId: "i1" })),
      "not-moderator",
    );
  });

  it("does not delete the item being voted", () => {
    const state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i2" }]]);
    assert.equal(
      err(reduce(state, MOD, { type: "deleteItem", sessionId: "s1", itemId: "i2" })),
      "item-active",
    );
  });

  it("lets only the moderator start a vote, on any item in any order", () => {
    const state = setup();
    assert.equal(
      err(reduce(state, ANA, { type: "startVote", sessionId: "s1", itemId: "i3" })),
      "not-moderator",
    );
    const voting = run(state, [[MOD, { type: "startVote", sessionId: "s1", itemId: "i3" }]]);
    assert.equal(session(voting).activeItemId, "i3");
    assert.equal(item(voting, "i3").status, "voting");
    assert.equal(item(voting, "i1").status, "pending");
  });

  it("lets a voter pick, change and take back a card from the deck", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [
      [ANA, "5"],
      [ANA, "8"],
    ]);
    assert.equal(session(state).votes[ANA], "8");
    state = run(state, [[ANA, { type: "castVote", sessionId: "s1", card: null }]]);
    assert.equal(session(state).votes[ANA], undefined);
    assert.equal(
      err(reduce(state, ANA, { type: "castVote", sessionId: "s1", card: "XL" })),
      "invalid-card",
    );
    assert.equal(
      err(reduce(state, CAN, { type: "castVote", sessionId: "s1", card: "5" })),
      "not-voter",
    );
  });

  it("refuses votes when no item is in voting", () => {
    assert.equal(
      err(reduce(setup(), ANA, { type: "castVote", sessionId: "s1", card: "5" })),
      "not-voting",
    );
  });

  it("reveals with partial votes, but not with none, and then locks the cards", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    assert.equal(err(reduce(state, MOD, { type: "reveal", sessionId: "s1" })), "no-votes");
    state = vote(state, [
      [ANA, "5"],
      [MOD, "8"],
    ]);
    assert.equal(err(reduce(state, ANA, { type: "reveal", sessionId: "s1" })), "not-moderator");
    state = run(state, [[MOD, { type: "reveal", sessionId: "s1" }]]);
    assert.equal(item(state, "i1").status, "revealed");
    assert.equal(
      err(reduce(state, BEN, { type: "castVote", sessionId: "s1", card: "3" })),
      "not-voting",
    );
  });

  it("votes again from a revealed item with no votes left", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [[ANA, "5"]]);
    assert.equal(err(reduce(state, MOD, { type: "revote", sessionId: "s1" })), "not-revealed");
    state = run(state, [
      [MOD, { type: "reveal", sessionId: "s1" }],
      [MOD, { type: "revote", sessionId: "s1" }],
    ]);
    assert.equal(item(state, "i1").status, "voting");
    assert.deepEqual(session(state).votes, {});
  });

  it("saves a regular card as the estimate and leaves no active item", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [[ANA, "5"]]);
    assert.equal(
      err(reduce(state, MOD, { type: "saveEstimate", sessionId: "s1", card: "5" })),
      "not-revealed",
    );
    state = run(state, [[MOD, { type: "reveal", sessionId: "s1" }]]);
    assert.equal(
      err(reduce(state, MOD, { type: "saveEstimate", sessionId: "s1", card: "?" })),
      "invalid-card",
    );
    assert.equal(
      err(reduce(state, ANA, { type: "saveEstimate", sessionId: "s1", card: "5" })),
      "not-moderator",
    );
    state = run(state, [[MOD, { type: "saveEstimate", sessionId: "s1", card: "5" }]]);
    assert.deepEqual(item(state, "i1"), {
      id: "i1",
      title: "Login page",
      description: null,
      status: "estimated",
      estimate: "5",
      before: null,
    });
    assert.equal(session(state).activeItemId, null);
    assert.deepEqual(session(state).votes, {});
  });

  it("skips an item in voting or revealed", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = run(state, [[MOD, { type: "skip", sessionId: "s1" }]]);
    assert.equal(item(state, "i1").status, "skipped");
    assert.equal(session(state).activeItemId, null);
    assert.equal(err(reduce(state, MOD, { type: "skip", sessionId: "s1" })), "not-voting");
  });

  it("returns an interrupted first vote to pending", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [[ANA, "5"]]);
    state = run(state, [[MOD, { type: "startVote", sessionId: "s1", itemId: "i2" }]]);
    assert.equal(item(state, "i1").status, "pending");
    assert.equal(item(state, "i1").before, null);
    assert.equal(item(state, "i2").status, "voting");
    assert.deepEqual(session(state).votes, {});
  });

  it("re-votes an estimated item, keeps the previous estimate until a new one is saved, and restores it on interrupt", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [[ANA, "5"]]);
    state = run(state, [
      [MOD, { type: "reveal", sessionId: "s1" }],
      [MOD, { type: "saveEstimate", sessionId: "s1", card: "5" }],
      [MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }],
    ]);
    assert.equal(item(state, "i1").status, "voting");
    assert.deepEqual(item(state, "i1").before, { status: "estimated", estimate: "5" });

    const interrupted = run(state, [[MOD, { type: "startVote", sessionId: "s1", itemId: "i2" }]]);
    assert.equal(item(interrupted, "i1").status, "estimated");
    assert.equal(item(interrupted, "i1").estimate, "5");

    state = vote(state, [[ANA, "8"]]);
    state = run(state, [
      [MOD, { type: "reveal", sessionId: "s1" }],
      [MOD, { type: "saveEstimate", sessionId: "s1", card: "8" }],
    ]);
    assert.equal(item(state, "i1").estimate, "8");
    assert.equal(item(state, "i1").before, null);
  });

  it("re-votes a skipped item with no previous estimate, and skipping it again keeps it skipped", () => {
    let state = run(setup(), [
      [MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }],
      [MOD, { type: "skip", sessionId: "s1" }],
      [MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }],
    ]);
    assert.deepEqual(item(state, "i1").before, { status: "skipped", estimate: null });
    state = run(state, [[MOD, { type: "skip", sessionId: "s1" }]]);
    assert.equal(item(state, "i1").status, "skipped");
  });

  it("does not start a vote on the item already active", () => {
    const state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    assert.equal(
      err(reduce(state, MOD, { type: "startVote", sessionId: "s1", itemId: "i1" })),
      "item-active",
    );
  });
});

describe("session view", () => {
  it("hides other members' vote values while voting", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [
      [ANA, "13"],
      [BEN, "5"],
    ]);
    const view = viewSession(session(state), ANA);
    assert.deepEqual(view.votedIds, [ANA, BEN]);
    assert.equal(view.myVote, "13");
    assert.equal(view.revealedVotes, null);
    assert.equal("votes" in view.session, false);
    const withoutDeck = { ...view, session: { ...view.session, deck: null } };
    assert.equal(JSON.stringify(withoutDeck).includes('"5"'), false, "BEN's 5 is not in the view");
    assert.equal(view.activeItem?.id, "i1");
    assert.deepEqual(view.viewer, {
      participant: { userId: ANA, role: "voter" },
      isModerator: false,
    });
  });

  it("shows every vote after reveal, also to members who have not joined", () => {
    let state = run(setup(), [[MOD, { type: "startVote", sessionId: "s1", itemId: "i1" }]]);
    state = vote(state, [
      [ANA, "13"],
      [BEN, "5"],
    ]);
    state = run(state, [[MOD, { type: "reveal", sessionId: "s1" }]]);
    const view = viewSession(session(state), CAN);
    assert.deepEqual(view.revealedVotes, { [ANA]: "13", [BEN]: "5" });
    assert.equal(view.myVote, null);
    assert.deepEqual(view.viewer, { participant: null, isModerator: false });
    assert.equal(viewSession(session(state), MOD).viewer.isModerator, true);
  });
});
