/** The plugin's routes. The host has already checked the session cookie and the room. */
import { randomUUID } from "node:crypto";

import { type PluginAppCtx, type PluginReqCtx, PluginHttpError } from "@abinest/plugin-sdk-server";
import { type z } from "zod";

import {
  addItemBody,
  castVoteBody,
  createSessionBody,
  editItemBody,
  itemBody,
  saveEstimateBody,
  sessionBody,
  setRoleBody,
} from "./schemas.ts";
import {
  type ActionContext,
  type SessionAction,
  createSession,
  listSessions,
  readSession,
  runAction,
} from "./session-actions.ts";

import type { RouteBodies } from "../shared/poker-api.js";

interface Caller {
  roomId: string;
  userId: string;
}

/** Only this plugin's poker rooms; the host also lets other plugins' rooms reach a room route. */
function callerOf(pluginId: string, req: PluginReqCtx): Caller {
  const { room, auth } = req;
  if (!room || !auth.user || room.plugin?.id !== pluginId || room.plugin.type !== "poker") {
    throw new PluginHttpError(404, "ROOM_NOT_POKER");
  }
  return { roomId: room.id, userId: auth.user.userId };
}

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new PluginHttpError(422, "INVALID_REQUEST");
  return result.data;
}

export function registerRoutes(app: PluginAppCtx, context: ActionContext): void {
  function register(
    method: "GET" | "POST",
    path: string,
    handle: (caller: Caller, req: PluginReqCtx) => Promise<unknown>,
  ) {
    app.routes.register({
      method,
      path,
      scope: "room",
      roomKinds: ["PLUGIN"],
      handle: async (req) => handle(callerOf(app.pluginId, req), req),
    });
  }

  /** One route per action on an existing session: its body, and the model action it stands for. */
  function action<T>(
    path: keyof RouteBodies,
    schema: z.ZodType<T>,
    toAction: (body: T) => SessionAction,
  ) {
    register("POST", path, ({ roomId, userId }, req) =>
      runAction(context, { roomId, actorId: userId, action: toAction(parse(schema, req.body)) }),
    );
  }

  register("GET", "/sessions", ({ roomId }) => listSessions(context, roomId));
  register("GET", "/session", ({ roomId, userId }, req) => {
    const { sessionId } = parse(sessionBody, req.query);
    return readSession(context, { roomId, viewerId: userId, sessionId });
  });
  register("POST", "/session/create", ({ roomId, userId }, req) => {
    const { title, deck } = parse(createSessionBody, req.body);
    return createSession(context, { roomId, actorId: userId, title, deck });
  });

  action("/session/end", sessionBody, ({ sessionId }) => ({
    type: "endSession",
    sessionId,
    now: new Date().toISOString(),
  }));
  action("/session/join", sessionBody, ({ sessionId }) => ({ type: "join", sessionId }));
  action("/session/leave", sessionBody, ({ sessionId }) => ({ type: "leave", sessionId }));
  action("/session/role", setRoleBody, ({ sessionId, userId, role }) => ({
    type: "setRole",
    sessionId,
    userId,
    role,
  }));
  action("/item/add", addItemBody, ({ sessionId, title, description }) => ({
    type: "addItem",
    sessionId,
    id: randomUUID(),
    title,
    description,
  }));
  action("/item/edit", editItemBody, ({ sessionId, itemId, title, description }) => ({
    type: "editItem",
    sessionId,
    itemId,
    title,
    description,
  }));
  action("/item/delete", itemBody, ({ sessionId, itemId }) => ({
    type: "deleteItem",
    sessionId,
    itemId,
  }));
  action("/vote/start", itemBody, ({ sessionId, itemId }) => ({
    type: "startVote",
    sessionId,
    itemId,
  }));
  action("/vote/cast", castVoteBody, ({ sessionId, card }) => ({
    type: "castVote",
    sessionId,
    card,
  }));
  action("/vote/reveal", sessionBody, ({ sessionId }) => ({ type: "reveal", sessionId }));
  action("/vote/restart", sessionBody, ({ sessionId }) => ({ type: "revote", sessionId }));
  action("/vote/estimate", saveEstimateBody, ({ sessionId, card }) => ({
    type: "saveEstimate",
    sessionId,
    card,
  }));
  action("/vote/skip", sessionBody, ({ sessionId }) => ({ type: "skip", sessionId }));
}
