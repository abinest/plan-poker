<script setup lang="ts">
import { usePluginContext, type PanelRoomQuery } from "@abinest/plugin-sdk-panel";
import { computed, watch } from "vue";

import { sessionFromQuery, sessionQuery } from "../store/room-link";
import { provideRoomStore, useRoomStore } from "../store/room-store";

import LoadState from "./LoadState.vue";
import SessionList from "./SessionList.vue";
import SessionView from "./SessionView.vue";

import type { SummaryEvent, SummaryEventName } from "../../shared/poker-api";

const props = defineProps<{
  roomId: string;
  roomType: string;
  archived: boolean;
  /** The room's URL query; `session` names the open session, and without it the list shows. */
  query: PanelRoomQuery;
}>();

const { realtime, navigation } = usePluginContext();
const store = useRoomStore();
provideRoomStore(store);

/** The URL is the only record of the open session, so reload, links and back all agree. */
const sessionId = computed(() => sessionFromQuery(props.query));

const SUMMARY: SummaryEventName = "session.summary";

// The host may reuse this component for another poker room; the screen follows that room's URL.
watch(
  () => props.roomId,
  (roomId, _previous, onCleanup) => {
    store.enterRoom(roomId);

    const channel = realtime.channel("room", { roomId });
    channel.on(SUMMARY, (data) => store.receiveSummary(data as unknown as SummaryEvent));
    // Changes made before the server accepted the subscription, or during a break, are loaded.
    channel.onReconnect(() => store.loadList());
    onCleanup(() => channel.release());
  },
  { immediate: true },
);

/** Opens a session, or the list for null, as a new history entry. */
function open(id: string | null) {
  navigation.openRoom(props.roomId, { query: sessionQuery(id) });
}
</script>

<template>
  <div class="poker-room">
    <template v-if="sessionId === null">
      <LoadState
        v-if="store.list.value.status !== 'ready'"
        :failed="store.list.value.status === 'error'"
        @retry="store.loadList()"
      />
      <SessionList v-else :archived="archived" @open="open" />
    </template>
    <SessionView
      v-else
      :key="`${roomId}:${sessionId}`"
      :room-id="roomId"
      :session-id="sessionId"
      :archived="archived"
      @back="open(null)"
    />
  </div>
</template>

<style scoped>
.poker-room {
  box-sizing: border-box;
  height: 100%;
  overflow-y: auto;
  padding: 20px 24px 32px;
}

@media (prefers-reduced-motion: no-preference) {
  .poker-room {
    scroll-behavior: smooth;
  }
}
</style>
