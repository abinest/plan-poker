<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { NEmpty, NPageHeader } from "naive-ui";
import { computed, ref, watch } from "vue";

import { type en } from "../i18n";
import { provideRoomStore, useRoomStore } from "../store/room-store";

import SessionList from "./SessionList.vue";

const props = defineProps<{ roomId: string; roomType: string; archived: boolean }>();

const i18n = usePluginI18n<typeof en>();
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
    <!-- Replaced by SessionView in task 6.1. -->
    <NPageHeader v-else :title="session.session.title" @back="backToList">
      <NEmpty :description="i18n.t('sessions.noItems')" />
    </NPageHeader>
  </div>
</template>

<style scoped>
.poker-room {
  box-sizing: border-box;
  height: 100%;
  overflow-y: auto;
  padding: 20px 24px 32px;
}
</style>
