import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isPluginHttpError } from "@abinest/plugin-sdk-server";

import { modelError } from "../src/server/errors.ts";
import type { ModelError } from "../src/shared/poker-model.ts";

/** A record, so a new model error does not compile until it is listed here. */
const EXPECTED: Record<ModelError, [number, string]> = {
  "session-not-found": [404, "SESSION_NOT_FOUND"],
  "item-not-found": [404, "ITEM_NOT_FOUND"],
  "not-moderator": [403, "NOT_MODERATOR"],
  "not-allowed": [403, "NOT_ALLOWED"],
  "not-voter": [403, "NOT_VOTER"],
  "not-participant": [403, "NOT_PARTICIPANT"],
  "invalid-title": [422, "INVALID_TITLE"],
  "invalid-description": [422, "INVALID_DESCRIPTION"],
  "invalid-deck": [422, "INVALID_DECK"],
  "invalid-card": [422, "INVALID_CARD"],
  "not-open": [409, "NOT_OPEN"],
  "not-voting": [409, "NOT_VOTING"],
  "not-revealed": [409, "NOT_REVEALED"],
  "no-votes": [409, "NO_VOTES"],
  "item-active": [409, "ITEM_ACTIVE"],
  "already-joined": [409, "ALREADY_JOINED"],
  "moderator-cannot-leave": [409, "MODERATOR_CANNOT_LEAVE"],
  "session-exists": [409, "SESSION_EXISTS"],
  "item-exists": [409, "ITEM_EXISTS"],
};

describe("model errors as route rejections", () => {
  for (const [error, [status, code]] of Object.entries(EXPECTED)) {
    it(`${error} is ${status} ${code}`, () => {
      const rejection = modelError(error as ModelError);
      assert.ok(isPluginHttpError(rejection));
      assert.equal(rejection.status, status);
      assert.equal(rejection.code, code);
    });
  }
});
