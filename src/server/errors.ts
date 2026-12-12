import { PluginHttpError, type PluginHttpErrorStatus } from "@abinest/plugin-sdk-server";

import type { ModelError } from "../shared/poker-model.js";

/** Missing things are 404, missing rights 403, bad input 422 and a state that moved on 409. */
const STATUS: Readonly<Record<ModelError, PluginHttpErrorStatus>> = {
  "session-not-found": 404,
  "item-not-found": 404,
  "not-moderator": 403,
  "not-allowed": 403,
  "not-voter": 403,
  "not-participant": 403,
  "invalid-title": 422,
  "invalid-description": 422,
  "invalid-deck": 422,
  "invalid-card": 422,
  "not-open": 409,
  "not-voting": 409,
  "not-revealed": 409,
  "no-votes": 409,
  "item-active": 409,
  "already-joined": 409,
  "moderator-cannot-leave": 409,
  "session-exists": 409,
  "item-exists": 409,
};

/** The route rejection for an action the model refused, e.g. `not-moderator` as `NOT_MODERATOR`. */
export function modelError(error: ModelError): PluginHttpError {
  return new PluginHttpError(STATUS[error], error.toUpperCase().replaceAll("-", "_"));
}
