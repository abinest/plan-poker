import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  type PluginAppCtx,
  type PluginChannelDefinition,
  type PluginCommand,
  type PluginReqRoom,
  type PluginRoomTypeDefinition,
  type PluginRoute,
  isPluginHttpError,
} from "@abinest/plugin-sdk-server";

import type { PrismaClient } from "../src/server/generated/prisma/client.js";
import { createPlanPokerPlugin } from "../src/server/plugin.ts";

const noopLog = {
  info() {
    return;
  },
  warn() {
    return;
  },
  error() {
    return;
  },
};

async function startPlugin() {
  const routes: PluginRoute[] = [];
  const commands: PluginCommand[] = [];
  const roomTypes: PluginRoomTypeDefinition[] = [];
  const channels: PluginChannelDefinition[] = [];
  const prisma = { $disconnect: async () => undefined } as unknown as PrismaClient;
  const plugin = createPlanPokerPlugin(() => prisma);
  const app: PluginAppCtx = {
    pluginId: "plan-poker",
    version: "0.0.1",
    root: "/plugins/plan-poker",
    db: {
      url: "postgresql://abinest:abinest@127.0.0.1:5432/abinest?schema=p_plan_poker",
      schema: "p_plan_poker",
      migrate: false,
    },
    log: noopLog,
    routes: {
      register(route) {
        routes.push(route);
      },
    },
    commands: {
      register(command) {
        commands.push(command);
      },
    },
    users: {
      get: async () => [],
      search: async () => [],
    },
    projects: {
      get: async () => null,
      members: async () => ({ data: [], nextCursor: null, hasMore: false }),
    },
    rooms: {
      registerType(roomType) {
        roomTypes.push(roomType);
      },
      get: async () => null,
      participants: async () => ({ data: [], nextCursor: null, hasMore: false }),
    },
    messages: {
      send(input) {
        return input;
      },
    },
    embeds: {
      create: async () => ({ id: "embed-1" }),
    },
    realtime: {
      registerChannel(channel) {
        channels.push(channel);
      },
      publish: async () => undefined,
      kick: async () => undefined,
      close: async () => undefined,
    },
  };
  await plugin.start(app);
  return { plugin, routes, commands, roomTypes, channels };
}

describe("plan-poker", () => {
  it("registers the poker room type", async () => {
    const { roomTypes } = await startPlugin();
    assert.deepEqual(roomTypes, [{ type: "poker" }]);
  });

  it("registers a route per read and per action, scoped to plugin rooms", async () => {
    const { routes, commands } = await startPlugin();
    assert.deepEqual(
      routes.map((route) => `${route.method} ${route.path}`),
      [
        "GET /sessions",
        "GET /session",
        "POST /session/create",
        "POST /session/end",
        "POST /session/join",
        "POST /session/leave",
        "POST /session/role",
        "POST /item/add",
        "POST /item/edit",
        "POST /item/delete",
        "POST /vote/start",
        "POST /vote/cast",
        "POST /vote/reveal",
        "POST /vote/restart",
        "POST /vote/estimate",
        "POST /vote/skip",
      ],
    );
    for (const route of routes) {
      assert.deepEqual([route.scope, route.roomKinds], ["room", ["PLUGIN"]], route.path);
      assert.equal(route.auth ?? "session", "session", route.path);
    }
    assert.deepEqual(commands, []);
  });

  it("registers the room and session channels", async () => {
    const { channels } = await startPlugin();
    assert.deepEqual(
      channels.map((channel) => channel.name),
      ["room", "session"],
    );
  });

  it("rejects another plugin's room and another room type on every route", async () => {
    const { routes } = await startPlugin();
    for (const plugin of [
      { id: "other-plugin", type: "poker" },
      { id: "plan-poker", type: "board" },
      null,
    ]) {
      for (const route of routes) {
        await assert.rejects(
          async () => route.handle(request(plugin)),
          rejection(404, "ROOM_NOT_POKER"),
          route.path,
        );
      }
    }
  });

  it("answers an invalid body or query with 422", async () => {
    const { routes } = await startPlugin();
    for (const route of routes.filter((candidate) => candidate.path !== "/sessions")) {
      await assert.rejects(
        async () => route.handle(request({ id: "plan-poker", type: "poker" })),
        rejection(422, "INVALID_REQUEST"),
        route.path,
      );
    }
  });
});

/** A signed-in request into a room, with a body and query that miss every field but `roomId`. */
function request(plugin: PluginReqRoom["plugin"]) {
  return {
    auth: { user: { userId: "ana", email: "ana@example.com", role: "USER" as const } },
    query: { roomId: "r1" },
    body: { roomId: "r1" },
    room: { id: "r1", kind: "PLUGIN" as const, archived: false, projectId: "p1", plugin },
    embed: null,
  };
}

function rejection(status: number, code: string) {
  return (error: unknown) =>
    isPluginHttpError(error) && error.status === status && error.code === code;
}
