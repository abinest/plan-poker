import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  type PluginAppCtx,
  type PluginCommand,
  type PluginRoomTypeDefinition,
  type PluginRoute,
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
      registerChannel() {
        return;
      },
      publish: async () => undefined,
      kick: async () => undefined,
      close: async () => undefined,
    },
  };
  await plugin.start(app);
  return { plugin, routes, commands, roomTypes };
}

describe("plan-poker", () => {
  it("registers the poker room type", async () => {
    const { roomTypes } = await startPlugin();
    assert.deepEqual(roomTypes, [{ type: "poker" }]);
  });

  it("registers no routes or commands", async () => {
    const { routes, commands } = await startPlugin();
    assert.deepEqual(routes, []);
    assert.deepEqual(commands, []);
  });
});
