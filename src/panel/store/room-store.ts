/**
 * The panel's state of one poker room: the session list and the open session, loaded from the
 * plugin's routes and kept in step by its live events. Create it in the room renderer; the
 * components below inject it.
 */
import { PluginApiError, usePluginContext, usePluginI18n } from "@abinest/plugin-sdk-panel";
import { useMessage } from "naive-ui";
import { type InjectionKey, type Ref, inject, provide, shallowRef } from "vue";

import { applyPatch, decideUpdate } from "../../shared/poker-sync";
import { type en } from "../i18n";

import { isSessionMissing } from "./room-link";

import type {
  MemberProfile,
  RouteBodies,
  SessionEvent,
  SessionList,
  SessionSummary,
  SessionView,
  SummaryEvent,
  Users,
} from "../../shared/poker-api";
import type { Deck } from "../../shared/poker-model";

export type LoadStatus = "loading" | "ready" | "error";
/** A session also may not exist in the room, as a link to it can name any id. */
export type SessionStatus = LoadStatus | "not-found";

export interface ListState {
  status: LoadStatus;
  /** Newest session first. */
  sessions: SessionSummary[];
  users: Users;
}

export interface SessionState {
  id: string;
  status: SessionStatus;
  /** Null until the first load answers. */
  view: SessionView | null;
}

/** The actions on the open session, by route. */
export type ActionPath = Exclude<keyof RouteBodies, "/session/create">;
/** What a component states about an action; the store knows the room and the session. */
export type ActionBody<P extends ActionPath> = Omit<RouteBodies[P], "roomId" | "sessionId">;

export interface RoomStore {
  list: Readonly<Ref<ListState>>;
  /** The open session; null on the list. */
  session: Readonly<Ref<SessionState | null>>;
  /** The current member's user id. */
  readonly me: string;
  /** The profile of a member the list or the open session mentions. */
  profile(userId: string): MemberProfile | undefined;
  /** Forgets the previous room and loads this one's list. */
  enterRoom(roomId: string): void;
  loadList(): Promise<void>;
  /** Applies one `session.summary` event. */
  receiveSummary(event: SummaryEvent): void;
  openSession(sessionId: string): void;
  closeSession(sessionId: string): void;
  loadSession(): Promise<void>;
  /** Applies one event of the open session's channel. */
  receive(event: SessionEvent): void;
  /**
   * Posts an action on the open session. False when it was refused, with an error message shown, or
   * when the control `key` names is still waiting for its previous request.
   */
  dispatch<P extends ActionPath>(path: P, body: ActionBody<P>, key?: string): Promise<boolean>;
  /** Opens a new session and returns its id; null when that failed. */
  create(title: string, deck: Deck): Promise<string | null>;
  /** Whether the request of the control `key` names is still on its way. */
  isPending(key: string): boolean;
}

/** The loading of the open session. `asked` counts requests, so one made during a load repeats it. */
interface OpenSession {
  id: string;
  loading: boolean;
  asked: number;
}

export function useRoomStore(): RoomStore {
  const ctx = usePluginContext();
  const { api } = ctx;
  const message = useMessage();
  const i18n = usePluginI18n<typeof en>();

  const list = shallowRef<ListState>({ status: "loading", sessions: [], users: {} });
  const session = shallowRef<SessionState | null>(null);
  const pending = shallowRef<ReadonlySet<string>>(new Set());

  /** A new object per room and per opened session: answers for an earlier one are dropped. */
  let room = { id: "" };
  let open: OpenSession | null = null;

  const me = () => ctx.me()?.id ?? "";

  /** Adds rows and users to the list; a row only replaces an older revision of itself. */
  function mergeList(rows: SessionSummary[], users: Users, status: LoadStatus) {
    const byId = new Map(list.value.sessions.map((row) => [row.id, row]));
    for (const row of rows) {
      const shown = byId.get(row.id);
      if (!shown || row.revision > shown.revision) byId.set(row.id, row);
    }
    list.value = {
      status,
      sessions: [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      users: { ...list.value.users, ...users },
    };
  }

  async function loadList() {
    const asked = room;
    if (list.value.status === "error") list.value = { ...list.value, status: "loading" };
    try {
      const loaded = await api.get<SessionList>("/sessions", { roomId: asked.id });
      if (asked === room) mergeList(loaded.sessions, loaded.users, "ready");
    } catch (error) {
      console.warn("[plan-poker] loading the sessions failed", error);
      // A list already shown stays; the next event or reconnect loads it again.
      if (asked === room && list.value.status !== "ready") {
        list.value = { ...list.value, status: "error" };
      }
    }
  }

  /** Shows the view unless a newer revision of it is already shown. */
  function show(target: OpenSession, view: SessionView) {
    const state = session.value;
    if (target !== open || !state) return;
    if (state.view && view.revision < state.view.revision) return;
    session.value = { id: target.id, status: "ready", view };
  }

  async function loadSession() {
    const target = open;
    if (!target) return;
    target.asked += 1;
    if (target.loading) return;
    target.loading = true;
    if (session.value?.status === "error") session.value = { ...session.value, status: "loading" };
    let answered: number;
    do {
      answered = target.asked;
      try {
        const query = { roomId: room.id, sessionId: target.id };
        show(target, await api.get<SessionView>("/session", query));
      } catch (error) {
        console.warn("[plan-poker] loading the session failed", error);
        if (target === open && session.value) {
          if (isSessionMissing(error)) {
            // The session is gone, so what was shown of it must not stay.
            session.value = { id: target.id, status: "not-found", view: null };
          } else if (!session.value.view) {
            session.value = { ...session.value, status: "error" };
          }
        }
      }
    } while (target === open && answered !== target.asked);
    target.loading = false;
  }

  function setPending(key: string, waiting: boolean) {
    const next = new Set(pending.value);
    if (waiting) next.add(key);
    else next.delete(key);
    pending.value = next;
  }

  /** Runs one request for the control `key` names, with the error message when it is refused. */
  async function send<T>(key: string, request: () => Promise<T>): Promise<T | null> {
    if (pending.value.has(key)) return null;
    setPending(key, true);
    try {
      return await request();
    } catch (error) {
      if (!(error instanceof PluginApiError)) throw error;
      console.warn("[plan-poker] action refused", error.status, error.pluginCode ?? error.code);
      message.error(i18n.t("errors.action"));
      return null;
    } finally {
      setPending(key, false);
    }
  }

  return {
    list,
    session,
    get me() {
      return me();
    },
    profile: (userId) => session.value?.view?.users[userId] ?? list.value.users[userId],
    enterRoom(roomId) {
      room = { id: roomId };
      open = null;
      session.value = null;
      pending.value = new Set();
      list.value = { status: "loading", sessions: [], users: {} };
      void loadList();
    },
    loadList,
    receiveSummary(event) {
      if (event.summary) {
        mergeList([event.summary], event.users ?? {}, list.value.status);
        return;
      }
      const shown = list.value.sessions.find((row) => row.id === event.sessionId);
      if (!shown || event.revision > shown.revision) void loadList();
    },
    openSession(sessionId) {
      open = { id: sessionId, loading: false, asked: 0 };
      session.value = { id: sessionId, status: "loading", view: null };
      void loadSession();
    },
    closeSession(sessionId) {
      if (open?.id !== sessionId) return;
      open = null;
      session.value = null;
    },
    loadSession,
    receive(event) {
      const view = session.value?.view;
      if (!view) {
        // The load on its way may not have this change yet.
        if (open) open.asked += 1;
        return;
      }
      const decision = decideUpdate(view.revision, event, me());
      if (decision === "reload") {
        void loadSession();
      } else if (decision === "apply" && event.patch && open) {
        show(open, applyPatch(view, event.revision, event.patch, me()));
      }
    },
    async dispatch(path, body, key = path) {
      const target = open;
      if (!target) return false;
      const view = await send(key, async () => {
        try {
          return await api.post<SessionView>(path, {
            ...body,
            roomId: room.id,
            sessionId: target.id,
          });
        } catch (error) {
          // The screen may be behind the server, which is why it refused: load it again.
          void loadSession();
          throw error;
        }
      });
      if (!view) return false;
      show(target, view);
      return true;
    },
    async create(title, deck) {
      const view = await send("create", () =>
        api.post<SessionView>("/session/create", { roomId: room.id, title, deck }),
      );
      return view?.session.id ?? null;
    },
    isPending: (key) => pending.value.has(key),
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
