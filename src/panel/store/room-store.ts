/**
 * In-panel session store: one `RoomState` per room for this page load, changed only through the
 * pure `reduce` of the shared model. The backend change replaces `dispatch` with plugin API calls
 * and refreshes the state from realtime events; components keep using the same functions.
 */
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { useMessage } from "naive-ui";
import {
  type ComputedRef,
  type InjectionKey,
  type ShallowRef,
  computed,
  inject,
  provide,
  shallowRef,
} from "vue";

import {
  type Action,
  type RoomState,
  type SessionView,
  emptyRoomState,
  reduce,
  viewSession,
} from "../../shared/poker-model";
import { type en } from "../i18n";

import { CURRENT_MEMBER_ID, addDemoSessions, fakeVoteActions, fakeVotersFor } from "./demo-data";

const rooms = new Map<string, ShallowRef<RoomState>>();

function roomRef(roomId: string): ShallowRef<RoomState> {
  let state = rooms.get(roomId);
  if (!state) {
    state = shallowRef(emptyRoomState());
    rooms.set(roomId, state);
  }
  return state;
}

/** A new id for a session or item. */
export function newId(): string {
  return crypto.randomUUID();
}

/** The current time as the model stores it. */
export function nowIso(): string {
  return new Date().toISOString();
}

export interface RoomStore {
  /** The room's sessions, newest first. */
  state: ComputedRef<RoomState>;
  /** The current member's user id. */
  me: string;
  /** What the current member may see of one session; null for an unknown id. */
  view(sessionId: string): SessionView | null;
  /** Applies an action as the current member; false, with an error message shown, when the model rejects it. */
  dispatch(action: Action): boolean;
  /** Adds the demo sessions to the room. */
  addDemoSessions(): void;
}

function apply(state: RoomState, actorId: string, action: Action): RoomState | null {
  const result = reduce(state, actorId, action);
  if (!result.ok) {
    console.warn(`[plan-poker] ${action.type} rejected: ${result.error}`, action);
    return null;
  }
  return result.state;
}

/** Fake members react the way the demo needs: join new sessions and vote when a vote opens. */
function afterDemoAction(state: RoomState, action: Action): RoomState {
  let next = state;
  if (action.type === "createSession") {
    for (const userId of fakeVotersFor(action.id)) {
      next = apply(next, userId, { type: "join", sessionId: action.id }) ?? next;
    }
  }
  if (action.type === "startVote" || action.type === "revote") {
    const session = next.sessions.find((candidate) => candidate.id === action.sessionId);
    for (const [userId, vote] of session ? fakeVoteActions(session) : []) {
      next = apply(next, userId, vote) ?? next;
    }
  }
  return next;
}

/**
 * The store of the room `roomId()` returns. Call it in a component's `setup`; it follows the
 * room when the host reuses the component for another room.
 */
export function useRoomStore(roomId: () => string): RoomStore {
  const message = useMessage();
  const i18n = usePluginI18n<typeof en>();
  const state = computed(() => roomRef(roomId()).value);

  return {
    state,
    me: CURRENT_MEMBER_ID,
    view(sessionId) {
      const session = state.value.sessions.find((candidate) => candidate.id === sessionId);
      return session ? viewSession(session, CURRENT_MEMBER_ID) : null;
    },
    dispatch(action) {
      const ref = roomRef(roomId());
      const next = apply(ref.value, CURRENT_MEMBER_ID, action);
      if (next === null) {
        message.error(i18n.t("errors.action"));
        return false;
      }
      ref.value = afterDemoAction(next, action);
      return true;
    },
    addDemoSessions() {
      const ref = roomRef(roomId());
      ref.value = addDemoSessions(ref.value, newId());
    },
  };
}

const ROOM_STORE_KEY: InjectionKey<RoomStore> = Symbol("plan-poker-room-store");

/** Makes the room store available to the components below the room renderer. */
export function provideRoomStore(store: RoomStore): void {
  provide(ROOM_STORE_KEY, store);
}

/** The room store the room renderer provided. */
export function injectRoomStore(): RoomStore {
  const store = inject(ROOM_STORE_KEY, null);
  if (!store) throw new Error("[plan-poker] the room store is used outside the room renderer");
  return store;
}
