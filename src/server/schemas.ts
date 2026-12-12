/**
 * The shapes requests must have. Lengths, decks and cards are the model's rules, so they are not
 * repeated here.
 */
import { z } from "zod";

import type {
  AddItemBody,
  CastVoteBody,
  CreateSessionBody,
  EditItemBody,
  ItemBody,
  SaveEstimateBody,
  SessionBody,
  SetRoleBody,
} from "../shared/poker-api.js";

const id = z.string().min(1);

export const sessionBody = z.object({
  roomId: id,
  sessionId: id,
}) satisfies z.ZodType<SessionBody>;

export const createSessionBody = z.object({
  roomId: id,
  title: z.string(),
  deck: z.object({
    preset: z.enum(["fibonacci", "tshirt", "custom"]),
    cards: z.array(z.string()),
    question: z.boolean(),
    coffee: z.boolean(),
  }),
}) satisfies z.ZodType<CreateSessionBody>;

export const setRoleBody = sessionBody.extend({
  userId: id,
  role: z.enum(["voter", "observer"]),
}) satisfies z.ZodType<SetRoleBody>;

const itemFields = { title: z.string(), description: z.string().nullable() };

export const addItemBody = sessionBody.extend(itemFields) satisfies z.ZodType<AddItemBody>;

export const itemBody = sessionBody.extend({ itemId: id }) satisfies z.ZodType<ItemBody>;

export const editItemBody = itemBody.extend(itemFields) satisfies z.ZodType<EditItemBody>;

export const castVoteBody = sessionBody.extend({
  card: z.string().nullable(),
}) satisfies z.ZodType<CastVoteBody>;

export const saveEstimateBody = sessionBody.extend({
  card: z.string(),
}) satisfies z.ZodType<SaveEstimateBody>;
