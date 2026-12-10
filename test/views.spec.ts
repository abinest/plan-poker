import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { memberView, sessionSummary, toUsers } from "../src/server/views.ts";
import { type Session, presetDeck } from "../src/shared/poker-model.ts";

const MOD = "mod";
const BURAK = "burak";
const CEM = "cem";
const ECE = "ece";

/** Item i1 under the given status, with Burak on 8 and Cem on 13. */
function session(status: "voting" | "revealed"): Session {
  return {
    id: "s1",
    title: "Sprint 42",
    deck: presetDeck("fibonacci"),
    moderatorId: MOD,
    status: "open",
    createdAt: "2026-12-10T10:00:00.000Z",
    endedAt: null,
    participants: [
      { userId: MOD, role: "voter" },
      { userId: BURAK, role: "voter" },
      { userId: CEM, role: "voter" },
    ],
    items: [
      {
        id: "i0",
        title: "Login page",
        description: null,
        status: "estimated",
        estimate: "5",
        before: null,
      },
      {
        id: "i1",
        title: "Password reset",
        description: null,
        status,
        estimate: null,
        before: { status: "pending", estimate: null },
      },
      {
        id: "i2",
        title: "Profile photo",
        description: null,
        status: "pending",
        estimate: null,
        before: null,
      },
    ],
    activeItemId: "i1",
    votes: { [BURAK]: "8", [CEM]: "13" },
  };
}

/** The response as sent, without the deck, which lists every card. */
function cardsAside(view: ReturnType<typeof memberView>): string {
  const { deck: _deck, ...rest } = view.session;
  return JSON.stringify({ ...view, session: rest });
}

describe("card values stay on the server until reveal", () => {
  it("tells a member who has not joined who voted, and no card", () => {
    const view = memberView(session("voting"), ECE, 7, {});
    assert.deepEqual(view.votedIds, [BURAK, CEM]);
    assert.equal(view.myVote, null);
    assert.equal(view.revealedVotes, null);
    assert.equal(view.revision, 7);
    assert.doesNotMatch(cardsAside(view), /"8"|"13"/);
  });

  it("gives a voter their own card only", () => {
    const view = memberView(session("voting"), BURAK, 7, {});
    assert.equal(view.myVote, "8");
    assert.doesNotMatch(cardsAside(view), /"13"/);
  });

  it("gives every card after reveal", () => {
    const view = memberView(session("revealed"), ECE, 8, {});
    assert.deepEqual(view.revealedVotes, { [BURAK]: "8", [CEM]: "13" });
  });

  it("puts no card in a list row, also after reveal", () => {
    for (const status of ["voting", "revealed"] as const) {
      assert.doesNotMatch(JSON.stringify(sessionSummary(session(status), 7)), /"8"|"13"/);
    }
  });
});

describe("a list row", () => {
  it("counts the items and names the one being voted", () => {
    const row = sessionSummary(session("voting"), 7);
    assert.deepEqual(row.activeItem, { id: "i1", title: "Password reset", status: "voting" });
    assert.deepEqual(row.votedIds, [BURAK, CEM]);
    assert.deepEqual(
      [row.deck, row.itemCount, row.estimatedCount, row.pendingCount, row.total, row.revision],
      ["fibonacci", 3, 1, 1, 5, 7],
    );
  });
});

describe("member profiles", () => {
  it("keeps the name, email and photo version; a blank name counts as none", () => {
    const photo = "2026-12-01T09:00:00.000Z";
    const users = toUsers([
      { id: BURAK, name: "Burak Yılmaz", email: "burak@example.com", avatarUpdatedAt: photo },
      { id: CEM, name: null, email: "cem@example.com", avatarUpdatedAt: null },
      { id: ECE, name: "  ", email: "ece@example.com", avatarUpdatedAt: null },
    ]);
    assert.deepEqual(users, {
      [BURAK]: { name: "Burak Yılmaz", email: "burak@example.com", avatarUpdatedAt: photo },
      [CEM]: { name: null, email: "cem@example.com", avatarUpdatedAt: null },
      [ECE]: { name: null, email: "ece@example.com", avatarUpdatedAt: null },
    });
  });
});
