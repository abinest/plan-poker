import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isSessionMissing, sessionFromQuery, sessionQuery } from "../src/panel/store/room-link.ts";

/** Has the fields of the panel SDK's `PluginApiError` that the check reads. */
class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly pluginCode: string | undefined;

  constructor(status: number, code?: string, pluginCode?: string) {
    super(`request failed with ${status}`);
    this.status = status;
    this.code = code;
    this.pluginCode = pluginCode;
  }
}

describe("sessionFromQuery", () => {
  it("shows the list for a room URL without a session", () => {
    assert.equal(sessionFromQuery({}), null);
  });

  it("shows the list for an empty session value", () => {
    assert.equal(sessionFromQuery({ session: "" }), null);
  });

  it("names the session of the query", () => {
    assert.equal(sessionFromQuery({ session: "s-1" }), "s-1");
  });

  it("ignores other keys", () => {
    assert.equal(sessionFromQuery({ issue: "42", tab: "items" }), null);
    assert.equal(sessionFromQuery({ issue: "42", session: "s-1" }), "s-1");
  });
});

describe("sessionQuery", () => {
  it("names the session", () => {
    assert.deepEqual(sessionQuery("s-1"), { session: "s-1" });
  });

  it("is empty for the list", () => {
    assert.deepEqual(sessionQuery(null), {});
  });

  it("is read back as the same session", () => {
    assert.equal(sessionFromQuery(sessionQuery("s-1")), "s-1");
    assert.equal(sessionFromQuery(sessionQuery(null)), null);
  });
});

describe("isSessionMissing", () => {
  it("is true for the server's SESSION_NOT_FOUND", () => {
    assert.equal(isSessionMissing(new ApiError(404, "PLUGIN_REJECTED", "SESSION_NOT_FOUND")), true);
  });

  it("is false for another 404", () => {
    assert.equal(isSessionMissing(new ApiError(404, "PLUGIN_REJECTED", "ROOM_NOT_POKER")), false);
    assert.equal(isSessionMissing(new ApiError(404, "NOT_FOUND")), false);
  });

  it("is false for a server failure", () => {
    assert.equal(isSessionMissing(new ApiError(500, "INTERNAL")), false);
  });

  it("is false for a network error", () => {
    assert.equal(isSessionMissing(new TypeError("Failed to fetch")), false);
  });

  it("is false for something that is not an object", () => {
    assert.equal(isSessionMissing(undefined), false);
    assert.equal(isSessionMissing(null), false);
    assert.equal(isSessionMissing("SESSION_NOT_FOUND"), false);
    assert.equal(isSessionMissing(404), false);
  });
});
