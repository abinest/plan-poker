/** The plugin's two realtime channels. A failed publish is logged and never fails an action. */
import type {
  ChannelName,
  SessionEvent,
  SessionEventName,
  SummaryEvent,
  SummaryEventName,
} from "../shared/poker-api.js";
import type { PluginAppCtx } from "@abinest/plugin-sdk-server";

export interface Live {
  /** Tells the members watching the session what changed. */
  sessionChanged(
    roomId: string,
    sessionId: string,
    name: SessionEventName,
    event: SessionEvent,
  ): Promise<void>;
  /** Tells the members watching the room's list about one session's row. */
  summaryChanged(roomId: string, event: SummaryEvent): Promise<void>;
}

const CHANNELS: readonly ChannelName[] = ["room", "session"];

export function createLive(
  app: Pick<PluginAppCtx, "realtime" | "log">,
): Live & { register(): void } {
  /** Sends the event; when the host refuses it, as it does one over its size limit, the small one. */
  async function publish(
    channel: ChannelName,
    target: { roomId: string; key?: string },
    full: { event: SessionEventName | SummaryEventName; data: object },
    small: { event: SessionEventName | SummaryEventName; data: object },
  ) {
    for (const { event, data } of [full, small]) {
      try {
        await app.realtime.publish({ channel, ...target, event, data: { ...data } });
        return;
      } catch (error) {
        app.log.warn(`publish of ${event} failed: ${String(error)}`);
      }
    }
  }

  return {
    register() {
      for (const name of CHANNELS) {
        // The host admits only members who see the room, so no `authorize` is needed.
        app.realtime.registerChannel({ name, scope: "room", roomKinds: ["PLUGIN"] });
      }
    },

    sessionChanged(roomId, sessionId, name, event) {
      const { revision, actorId } = event;
      return publish(
        "session",
        { roomId, key: sessionId },
        { event: name, data: event },
        { event: "session.changed", data: { revision, actorId } },
      );
    },

    summaryChanged(roomId, event) {
      const { sessionId, revision } = event;
      return publish(
        "room",
        { roomId },
        { event: "session.summary", data: event },
        { event: "session.summary", data: { sessionId, revision } },
      );
    },
  };
}
