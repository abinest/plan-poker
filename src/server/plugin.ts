import { definePlugin, runPrismaMigration, type PluginDb } from "@abinest/plugin-sdk-server";

import { createLive } from "./live.ts";
import { registerRoutes } from "./routes.ts";
import { createSessionRepository } from "./session-repository.ts";
import { toUsers } from "./views.ts";

import type { PrismaClient } from "./generated/prisma/client.js";

/** The host's `users.get` takes at most this many ids. */
const USER_LOOKUP_LIMIT = 100;

export function createPlanPokerPlugin(createPrisma: (db: PluginDb) => PrismaClient) {
  let prisma: PrismaClient | undefined;

  return definePlugin({
    async start(app) {
      await runPrismaMigration(app);
      prisma = createPrisma(app.db);
      app.rooms.registerType({ type: "poker" });

      const live = createLive(app);
      live.register();
      registerRoutes(app, {
        repository: createSessionRepository(prisma),
        live,
        log: app.log,
        async profiles(userIds) {
          const lookups = [];
          for (let start = 0; start < userIds.length; start += USER_LOOKUP_LIMIT) {
            lookups.push(app.users.get(userIds.slice(start, start + USER_LOOKUP_LIMIT)));
          }
          return toUsers((await Promise.all(lookups)).flat());
        },
      });
    },
    async stop() {
      await prisma?.$disconnect();
      prisma = undefined;
    },
  });
}
