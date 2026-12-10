import { definePlugin, runPrismaMigration, type PluginDb } from "@abinest/plugin-sdk-server";

import type { PrismaClient } from "./generated/prisma/client.js";

export function createPlanPokerPlugin(createPrisma: (db: PluginDb) => PrismaClient) {
  let prisma: PrismaClient | undefined;

  return definePlugin({
    async start(app) {
      await runPrismaMigration(app);
      prisma = createPrisma(app.db);
      app.rooms.registerType({ type: "poker" });
    },
    async stop() {
      await prisma?.$disconnect();
      prisma = undefined;
    },
  });
}
