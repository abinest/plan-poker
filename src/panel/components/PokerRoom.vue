<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { provideRoomStore, useRoomStore } from "../store/room-store";

import SessionList from "./SessionList.vue";
import SessionView from "./SessionView.vue";

const props = defineProps<{ roomId: string; roomType: string; archived: boolean }>();

const store = useRoomStore(() => props.roomId);
provideRoomStore(store);

type View = { kind: "list" } | { kind: "session"; id: string };
const view = ref<View>({ kind: "list" });

// The host may reuse this component for another poker room: start that room on its list.
watch(
  () => props.roomId,
  () => {
    view.value = { kind: "list" };
  },
);

const session = computed(() => (view.value.kind === "session" ? store.view(view.value.id) : null));

function openSession(sessionId: string) {
  view.value = { kind: "session", id: sessionId };
}

function backToList() {
  view.value = { kind: "list" };
}
</script>

<template>
  <div class="poker-room">
    <SessionList v-if="!session" :archived="archived" @open="openSession" />
    <SessionView v-else :data="session" :archived="archived" @back="backToList" />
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
