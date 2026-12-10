import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { PluginAppCtx, PluginChannelDefinition } from "@abinest/plugin-sdk-server";

import { createLive } from "../src/server/live.ts";

type Published = Parameters<PluginAppCtx["realtime"]["publish"]>[0];

/** A host that refuses data over `limit` characters. */
function fakeApp(limit = Number.POSITIVE_INFINITY) {
  const channels: PluginChannelDefinition[] = [];
  const published: Published[] = [];
  const warnings: string[] = [];
  const app: Pick<PluginAppCtx, "realtime" | "log"> = {
    realtime: {
      registerChannel(channel) {
        channels.push(channel);
      },
      async publish(input) {
        if (JSON.stringify(input.data).length > limit) throw new Error("too large");
        published.push(input);
      },
      kick: async () => undefined,
      close: async () => undefined,
    },
    log: {
      info: () => undefined,
      warn: (message) => warnings.push(message),
      error: () => undefined,
    },
  };
  return { live: createLive(app), channels, published, warnings };
}

const event = {
  revision: 3,
  actorId: "ana",
  patch: { vote: { votedIds: ["ana"], revealedVotes: null } },
};

describe("live channels", () => {
  it("registers the room and session channels for plugin rooms", () => {
    const { live, channels } = fakeApp();
    live.register();
    assert.deepEqual(channels, [
      { name: "room", scope: "room", roomKinds: ["PLUGIN"] },
      { name: "session", scope: "room", roomKinds: ["PLUGIN"] },
    ]);
  });

  it("publishes a session event to the session's instance", async () => {
    const { live, published } = fakeApp();
    await live.sessionChanged("r1", "s1", "vote.cast", event);
    assert.deepEqual(published, [
      { channel: "session", roomId: "r1", key: "s1", event: "vote.cast", data: event },
    ]);
  });

  it("falls back to the revision alone when the change does not fit", async () => {
    const { live, published, warnings } = fakeApp(40);
    await live.sessionChanged("r1", "s1", "vote.cast", event);
    assert.deepEqual(published, [
      {
        channel: "session",
        roomId: "r1",
        key: "s1",
        event: "session.changed",
        data: { revision: 3, actorId: "ana" },
      },
    ]);
    assert.equal(warnings.length, 1);
  });

  it("falls back to a row-less summary when the list row does not fit", async () => {
    const { live, published } = fakeApp(40);
    await live.summaryChanged("r1", {
      sessionId: "s1",
      revision: 3,
      users: { ana: { name: "Ana Longname", email: "ana@example.com", avatarUpdatedAt: null } },
    });
    assert.deepEqual(published, [
      {
        channel: "room",
        roomId: "r1",
        event: "session.summary",
        data: { sessionId: "s1", revision: 3 },
      },
    ]);
  });

  it("only logs when the host refuses both", async () => {
    const { live, published, warnings } = fakeApp(0);
    await live.sessionChanged("r1", "s1", "vote.cast", event);
    assert.deepEqual(published, []);
    assert.equal(warnings.length, 2);
  });
});
