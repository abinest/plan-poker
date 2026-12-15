<script setup lang="ts">
import { usePluginContext, usePluginI18n } from "@abinest/plugin-sdk-panel";
import { ArrowLeftIcon } from "@lucide/vue";
import { NButton, NIcon } from "naive-ui";
import { onBeforeUnmount } from "vue";

import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

import LoadState from "./LoadState.vue";
import SessionBoard from "./SessionBoard.vue";
import SessionNotFound from "./SessionNotFound.vue";

import type { SessionEvent, SessionEventName } from "../../shared/poker-api";

/**
 * One session's screen: it follows the session's live channel while it is open. The room renderer
 * keys it by session, so one instance shows one session.
 */
const props = defineProps<{ roomId: string; sessionId: string; archived: boolean }>();
const emit = defineEmits<{ back: [] }>();

const i18n = usePluginI18n<typeof en>();
const { realtime } = usePluginContext();
const store = injectRoomStore();

/** Every event of the channel; the record makes a missing name a type error. */
const EVENTS: Record<SessionEventName, true> = {
  "session.ended": true,
  "participant.joined": true,
  "participant.left": true,
  "participant.role-changed": true,
  "item.added": true,
  "item.edited": true,
  "item.deleted": true,
  "vote.started": true,
  "vote.cast": true,
  "vote.revealed": true,
  "vote.restarted": true,
  "item.estimated": true,
  "item.skipped": true,
  "session.changed": true,
};

store.openSession(props.sessionId);
const channel = realtime.channel("session", { roomId: props.roomId, key: props.sessionId });
for (const name of Object.keys(EVENTS)) {
  channel.on(name, (data) => store.receive(data as unknown as SessionEvent));
}
// Changes made before the server accepted the subscription, or during a break, are loaded.
channel.onReconnect(() => store.loadSession());
onBeforeUnmount(() => store.closeSession(props.sessionId));
</script>

<template>
  <div class="session-view">
    <header>
      <NButton text size="small" @click="emit('back')">
        <template #icon>
          <NIcon><ArrowLeftIcon /></NIcon>
        </template>
        {{ i18n.t("session.back") }}
      </NButton>
    </header>

    <SessionBoard
      v-if="store.session.value?.view"
      :data="store.session.value.view"
      :archived="archived"
    />
    <SessionNotFound v-else-if="store.session.value?.status === 'not-found'" @back="emit('back')" />
    <LoadState
      v-else
      :failed="store.session.value?.status === 'error'"
      @retry="store.loadSession()"
    />
  </div>
</template>

<style scoped>
.session-view {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
}

.session-view > :not(header) {
  align-self: stretch;
}
</style>
