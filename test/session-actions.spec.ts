import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isPluginHttpError } from "@abinest/plugin-sdk-server";

import { createLive } from "../src/server/live.ts";
import {
  type ActionContext,
  createSession,
  listSessions,
  readSession,
  runAction,
} from "../src/server/session-actions.ts";
import type { SessionRepository, StoredSession } from "../src/server/session-repository.ts";
import { type Session, presetDeck } from "../src/shared/poker-model.ts";

const MOD = "mod";
const ANA = "ana";

const SESSION: Session = {
  id: "s1",
  title: "Sprint 42",
  deck: presetDeck("fibonacci"),
  moderatorId: MOD,
  status: "open",
  createdAt: "2026-12-10T10:00:00.000Z",
  endedAt: null,
  participants: [{ userId: MOD, role: "voter" }],
  items: [],
  activeItemId: null,
  votes: {},
};

/** A repository holding one session of room r1, and a record of what happened in order. */
function fake(options: { publishFails?: boolean; session?: Session } = {}) {
  const calls: string[] = [];
  const published: { event: string; data: Record<string, unknown> }[] = [];
  const warnings: string[] = [];
  const session = options.session ?? SESSION;
  const stored: StoredSession = { session, roomId: "r1", revision: 8, lastPosition: 0 };
  const find = async (sessionId: string) => (sessionId === "s1" ? stored : null);

  const repository: SessionRepository = {
    async transaction(run) {
      const result = await run({
        async lock(sessionId) {
          calls.push("lock");
          if (sessionId !== "s1") throw Object.assign(new Error("not found"), { code: "P2025" });
        },
        load(sessionId) {
          calls.push("load");
          return find(sessionId);
        },
        async write() {
          calls.push("write");
        },
      });
      calls.push("commit");
      return result;
    },
    find,
    list: async () => [stored],
    async create() {
      calls.push("create");
    },
  };

  const log = {
    info: () => undefined,
    warn: (message: string) => warnings.push(message),
    error: () => undefined,
  };
  const context: ActionContext = {
    repository,
    log,
    live: createLive({
      log,
      realtime: {
        registerChannel: () => undefined,
        async publish({ event, data }) {
          if (options.publishFails) throw new Error("host is gone");
          calls.push("publish");
          published.push({ event, data });
        },
        kick: async () => undefined,
        close: async () => undefined,
      },
    }),
    profiles: async (userIds) =>
      Object.fromEntries(
        userIds.map((id) => [id, { name: id, email: `${id}@example.com`, avatarUpdatedAt: null }]),
      ),
  };
  return { context, calls, published, warnings };
}

const join = { type: "join", sessionId: "s1" } as const;

function rejectsWith(status: number, code: string) {
  return (error: unknown) =>
    isPluginHttpError(error) && error.status === status && error.code === code;
}

describe("running an action", () => {
  it("locks, reads, writes and commits before publishing once to each channel", async () => {
    const { context, calls, published } = fake();
    const view = await runAction(context, { roomId: "r1", actorId: ANA, action: join });
    assert.deepEqual(calls, ["lock", "load", "write", "commit", "publish", "publish"]);
    assert.deepEqual(
      published.map((message) => message.event),
      ["participant.joined", "session.summary"],
    );
    assert.deepEqual(published[0]?.data.actorId, ANA);
    assert.equal(published[0]?.data.revision, 8);
    assert.equal(view.revision, 8);
    assert.equal(view.viewer.participant?.userId, ANA);
    assert.deepEqual(Object.keys(view.users), [MOD, ANA]);
  });

  it("writes and publishes nothing when the model rejects it", async () => {
    const { context, calls, published } = fake();
    await assert.rejects(
      runAction(context, {
        roomId: "r1",
        actorId: ANA,
        action: { type: "reveal", sessionId: "s1" },
      }),
      rejectsWith(403, "NOT_MODERATOR"),
    );
    assert.deepEqual(calls, ["lock", "load"]);
    assert.deepEqual(published, []);
  });

  it("does not find a session of another room, or one that does not exist", async () => {
    for (const request of [
      { roomId: "r2", actorId: ANA, action: join },
      { roomId: "r1", actorId: ANA, action: { type: "join", sessionId: "nope" } as const },
    ]) {
      const { context, published } = fake();
      await assert.rejects(runAction(context, request), rejectsWith(404, "SESSION_NOT_FOUND"));
      assert.deepEqual(published, []);
    }
  });

  it("succeeds when publishing fails, and logs it", async () => {
    const { context, warnings } = fake({ publishFails: true });
    const view = await runAction(context, { roomId: "r1", actorId: ANA, action: join });
    assert.equal(view.viewer.participant?.userId, ANA);
    assert.ok(warnings.length > 0);
  });
});

/** Item i1 is being voted, i2 waits; the moderator has picked 5, Ana nothing yet. */
const VOTING: Session = {
  ...SESSION,
  participants: [...SESSION.participants, { userId: ANA, role: "voter" }],
  items: [
    { id: "i1", title: "Login", description: null, status: "voting", estimate: null, before: null },
    {
      id: "i2",
      title: "Search",
      description: null,
      status: "pending",
      estimate: null,
      before: null,
    },
  ],
  activeItemId: "i1",
  votes: { [MOD]: "5" },
};

describe("the list row", () => {
  async function eventsOf(actorId: string, action: Parameters<typeof runAction>[1]["action"]) {
    const { context, published } = fake({ session: VOTING });
    await runAction(context, { roomId: "r1", actorId, action });
    return published.map((message) => message.event);
  }

  it("is published when it changes", async () => {
    assert.deepEqual(await eventsOf(ANA, { type: "castVote", sessionId: "s1", card: "8" }), [
      "vote.cast",
      "session.summary",
    ]);
    assert.deepEqual(await eventsOf(MOD, { type: "castVote", sessionId: "s1", card: null }), [
      "vote.cast",
      "session.summary",
    ]);
  });

  it("is not published when it stays the same", async () => {
    assert.deepEqual(await eventsOf(MOD, { type: "castVote", sessionId: "s1", card: "13" }), [
      "vote.cast",
    ]);
    for (const itemId of ["i1", "i2"]) {
      const title = itemId === "i1" ? "Login" : "Search everything";
      assert.deepEqual(
        await eventsOf(MOD, {
          type: "editItem",
          sessionId: "s1",
          itemId,
          title,
          description: "With filters",
        }),
        ["item.edited"],
      );
    }
  });
});

describe("creating and reading", () => {
  it("stores a new session at revision 0 and tells only the room", async () => {
    const { context, calls, published } = fake();
    const view = await createSession(context, {
      roomId: "r1",
      actorId: ANA,
      title: "  Sprint 43  ",
      deck: presetDeck("tshirt"),
    });
    assert.deepEqual(calls, ["create", "publish"]);
    assert.equal(published[0]?.event, "session.summary");
    assert.deepEqual(
      [view.revision, view.session.title, view.session.moderatorId],
      [0, "Sprint 43", ANA],
    );
  });

  it("rejects an empty title and stores nothing", async () => {
    const { context, calls } = fake();
    await assert.rejects(
      createSession(context, {
        roomId: "r1",
        actorId: ANA,
        title: " ",
        deck: presetDeck("fibonacci"),
      }),
      rejectsWith(422, "INVALID_TITLE"),
    );
    assert.deepEqual(calls, []);
  });

  it("reads a session of the room only", async () => {
    const { context } = fake();
    const view = await readSession(context, { roomId: "r1", viewerId: ANA, sessionId: "s1" });
    assert.equal(view.revision, 8);
    await assert.rejects(
      readSession(context, { roomId: "r2", viewerId: ANA, sessionId: "s1" }),
      rejectsWith(404, "SESSION_NOT_FOUND"),
    );
  });

  it("lists the room's sessions with their participants' profiles", async () => {
    const { context } = fake();
    const list = await listSessions(context, "r1");
    assert.deepEqual(
      list.sessions.map((row) => [row.id, row.revision]),
      [["s1", 8]],
    );
    assert.deepEqual(Object.keys(list.users), [MOD]);
  });
});
