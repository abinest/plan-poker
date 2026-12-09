import { definePlugin, runPrismaMigration, type PluginDb } from "@abinest/plugin-sdk-server";

import { type PingResponse } from "./contract.ts";

import type { PrismaClient } from "./generated/prisma/client.js";

export function createPlanPokerPlugin(createPrisma: (db: PluginDb) => PrismaClient) {
  let prisma: PrismaClient | undefined;

  return definePlugin({
    async start(app) {
      await runPrismaMigration(app);
      prisma = createPrisma(app.db);

      app.routes.register({
        method: "GET",
        path: "/ping",
        auth: "session",
        handle: (req): PingResponse => {
          const user = req.auth.user;
          if (!user) {
            throw new Error("session route missing user");
          }
          app.log.info(`[PING]: ping from ${user.userId}`);
          return { userId: user.userId };
        },
      });

      app.commands.register({
        name: "plan-poker",
        handle: async (cmd) => {
          const client = prisma;
          if (!client) {
            throw new Error("plan-poker prisma is not started");
          }
          await client.planPokerEntry.create({
            data: { userId: cmd.userId, args: cmd.args },
          });
          return app.messages.send({
            roomId: cmd.roomId,
            body: `Plan Poker received: ${cmd.args || "(no arguments)"}`,
          });
        },
      });
    },
    async stop() {
      await prisma?.$disconnect();
      prisma = undefined;
    },
  });
}
