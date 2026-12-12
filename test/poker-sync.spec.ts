import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { SessionEvent, SessionPatch, SessionView } from "../src/shared/poker-api.ts";
import { type Item, presetDeck } from "../src/shared/poker-model.ts";
import { applyPatch, decideUpdate } from "../src/shared/poker-sync.ts";

const MOD = "mod";
const BURAK = "burak";
const CEM = "cem";

const login: Item = {
  id: "i1",
  title: "Login page",
  description: null,
  status: "pending",
  estimate: null,
  before: null,
};
const voting: Item = {
  ...login,
  status: "voting",
  before: { status: "pending", estimate: null },
};

/** Burak's screen at revision 41: MOD and Burak in an open session with one pending item. */
function screen(overrides: Partial<SessionView> = {}): SessionView {
  const participants = [
    { userId: MOD, role: "voter" as const },
    { userId: BURAK, role: "voter" as const },
  ];
  return {
    revision: 41,
    session: {
      id: "s1",
      title: "Sprint 42",
      deck: presetDeck("fibonacci"),
      moderatorId: MOD,
      status: "open",
      createdAt: "2026-12-10T10:00:00.000Z",
      endedAt: null,
      participants,
      items: [login],
      activeItemId: null,
    },
    activeItem: null,
    viewer: { participant: participants[1] ?? null, isModerator: false },
    votedIds: [],
    myVote: null,
    revealedVotes: null,
    users: { [MOD]: { name: "Ayşe", email: "ayse@example.com", avatarUpdatedAt: null } },
    ...overrides,
  };
}

/** Burak's screen while the item is in voting and Burak has picked 8. */
function votingScreen(): SessionView {
  const view = screen();
  return {
    ...view,
    session: { ...view.session, items: [voting], activeItemId: "i1" },
    activeItem: voting,
    votedIds: [BURAK],
    myVote: "8",
  };
}

function event(
  revision: number,
  actorId = MOD,
  patch: SessionPatch | undefined = {},
): SessionEvent {
  return { revision, actorId, patch };
}

describe("applying updates in order", () => {
  it("applies the next revision and then shows it", () => {
    assert.equal(decideUpdate(41, event(42), BURAK), "apply");
    assert.equal(applyPatch(screen(), 42, {}, BURAK).revision, 42);
  });

  it("ignores a revision that is not newer", () => {
    assert.equal(decideUpdate(42, event(42), BURAK), "ignore");
    assert.equal(decideUpdate(42, event(40), BURAK), "ignore");
    assert.equal(decideUpdate(42, event(42, BURAK), BURAK), "ignore");
  });

  it("reloads when a revision was missed", () => {
    assert.equal(decideUpdate(41, event(43), BURAK), "reload");
  });

  it("reloads on a newer change that carries no patch", () => {
    assert.equal(decideUpdate(41, { revision: 42, actorId: MOD }, BURAK), "reload");
    assert.equal(decideUpdate(42, { revision: 42, actorId: MOD }, BURAK), "ignore");
  });
});

describe("a member's own action in another screen", () => {
  it("reloads, so that screen learns the member's card", () => {
    const cast = event(42, CEM, { vote: { votedIds: [CEM], revealedVotes: null } });
    assert.equal(decideUpdate(41, cast, CEM), "reload");
    assert.equal(decideUpdate(41, cast, BURAK), "apply");
  });
});

describe("applying a patch", () => {
  it("adds a joining member with their profile", () => {
    const next = applyPatch(
      screen(),
      42,
      {
        participants: { upsert: [{ userId: CEM, role: "voter" }] },
        users: { [CEM]: { name: null, email: "cem@example.com", avatarUpdatedAt: null } },
      },
      BURAK,
    );
    assert.deepEqual(
      next.session.participants.map((p) => p.userId),
      [MOD, BURAK, CEM],
    );
    assert.deepEqual(Object.keys(next.users), [MOD, CEM]);
  });

  it("replaces a role in place and drops the viewer's hidden card", () => {
    const next = applyPatch(
      votingScreen(),
      42,
      {
        participants: { upsert: [{ userId: BURAK, role: "observer" }] },
        vote: { votedIds: [], revealedVotes: null },
      },
      BURAK,
    );
    assert.deepEqual(
      next.session.participants.map((p) => p.role),
      ["voter", "observer"],
    );
    assert.equal(next.viewer.participant?.role, "observer");
    assert.equal(next.myVote, null);
  });

  it("removes a member who left", () => {
    const next = applyPatch(screen(), 42, { participants: { remove: [MOD] } }, BURAK);
    assert.deepEqual(
      next.session.participants.map((p) => p.userId),
      [BURAK],
    );
  });

  it("adds, edits and deletes items", () => {
    const added = applyPatch(
      screen(),
      42,
      { items: { upsert: [{ ...login, id: "i2", title: "Password reset" }] } },
      BURAK,
    );
    const edited = applyPatch(
      added,
      43,
      { items: { upsert: [{ ...login, title: "Sign in" }] } },
      BURAK,
    );
    const deleted = applyPatch(edited, 44, { items: { remove: ["i2"] } }, BURAK);
    assert.deepEqual(
      edited.session.items.map((item) => item.title),
      ["Sign in", "Password reset"],
    );
    assert.deepEqual(
      deleted.session.items.map((item) => item.id),
      ["i1"],
    );
  });

  it("follows the active item when a vote starts", () => {
    const next = applyPatch(
      screen(),
      42,
      {
        session: { activeItemId: "i1" },
        items: { upsert: [voting] },
        vote: { votedIds: [], revealedVotes: null },
      },
      BURAK,
    );
    assert.equal(next.activeItem?.status, "voting");
    assert.equal(next.myVote, null);
  });

  it("keeps the viewer's card while others vote, and takes the reveal's cards", () => {
    const cast = applyPatch(
      votingScreen(),
      42,
      { vote: { votedIds: [BURAK, CEM], revealedVotes: null } },
      BURAK,
    );
    assert.equal(cast.myVote, "8");

    const revealed = applyPatch(
      cast,
      43,
      {
        items: { upsert: [{ ...voting, status: "revealed" }] },
        vote: { votedIds: [BURAK, CEM], revealedVotes: { [BURAK]: "8", [CEM]: "13" } },
      },
      BURAK,
    );
    assert.equal(revealed.activeItem?.status, "revealed");
    assert.deepEqual(revealed.revealedVotes, { [BURAK]: "8", [CEM]: "13" });
    assert.equal(revealed.myVote, "8");
  });

  it("does not change the view it was given", () => {
    const view = votingScreen();
    const copy = structuredClone(view);
    applyPatch(
      view,
      42,
      {
        participants: { upsert: [{ userId: BURAK, role: "observer" }] },
        items: { remove: ["i1"] },
        vote: { votedIds: [], revealedVotes: null },
      },
      BURAK,
    );
    assert.deepEqual(view, copy);
  });
});
