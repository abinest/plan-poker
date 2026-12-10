<script setup lang="ts">
import { usePluginContext } from "@abinest/plugin-sdk-panel";
import { ref, watch } from "vue";

import { provideRoomStore, useRoomStore } from "../store/room-store";

import LoadState from "./LoadState.vue";
import SessionList from "./SessionList.vue";
import SessionView from "./SessionView.vue";

import type { SummaryEvent, SummaryEventName } from "../../shared/poker-api";

const props = defineProps<{ roomId: string; roomType: string; archived: boolean }>();

const { realtime } = usePluginContext();
const store = useRoomStore();
provideRoomStore(store);

type View = { kind: "list" } | { kind: "session"; id: string };
const view = ref<View>({ kind: "list" });

const SUMMARY: SummaryEventName = "session.summary";

// The host may reuse this component for another poker room: start that room on its list.
watch(
  () => props.roomId,
  (roomId, _previous, onCleanup) => {
    view.value = { kind: "list" };
    store.enterRoom(roomId);

    const channel = realtime.channel("room", { roomId });
    channel.on(SUMMARY, (data) => store.receiveSummary(data as unknown as SummaryEvent));
    // Changes made before the server accepted the subscription, or during a break, are loaded.
    channel.onReconnect(() => store.loadList());
    onCleanup(() => channel.release());
  },
  { immediate: true },
);

function openSession(sessionId: string) {
  view.value = { kind: "session", id: sessionId };
}

function backToList() {
  view.value = { kind: "list" };
}
</script>

<template>
  <div class="poker-room">
    <template v-if="view.kind === 'list'">
      <LoadState
        v-if="store.list.value.status !== 'ready'"
        :failed="store.list.value.status === 'error'"
        @retry="store.loadList()"
      />
      <SessionList v-else :archived="archived" @open="openSession" />
    </template>
    <SessionView
      v-else
      :key="view.id"
      :room-id="roomId"
      :session-id="view.id"
      :archived="archived"
      @back="backToList"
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
