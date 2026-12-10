<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { PlusIcon, SpadeIcon } from "@lucide/vue";
import { NButton, NEmpty, NFlex, NH2, NH3, NIcon, NTag, NText } from "naive-ui";
import { computed, ref } from "vue";

import { type SessionView } from "../../shared/poker-model";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

import ActiveSessionCard from "./ActiveSessionCard.vue";
import CompletedSessions from "./CompletedSessions.vue";
import SessionForm from "./SessionForm.vue";

defineProps<{ archived: boolean }>();
const emit = defineEmits<{ open: [sessionId: string] }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();

const showForm = ref(false);

const sessions = computed(() => store.state.value.sessions);
const active = computed(() =>
  sessions.value
    .filter((session) => session.status === "open")
    .map((session) => store.view(session.id))
    .filter((view): view is SessionView => view !== null),
);
const completed = computed(() =>
  sessions.value
    .filter((session) => session.status === "completed")
    .sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? "")),
);

function openForm() {
  showForm.value = true;
}

function onCreated(sessionId: string) {
  emit("open", sessionId);
}
</script>

<template>
  <div class="session-list">
    <NFlex v-if="sessions.length === 0" class="session-list__empty" justify="center" align="center">
      <NEmpty size="large" :description="i18n.t('sessions.empty')">
        <template #icon>
          <NIcon><SpadeIcon /></NIcon>
        </template>
        <template v-if="!archived" #extra>
          <NFlex vertical align="center" :size="8">
            <NButton type="primary" @click="openForm">
              <template #icon>
                <NIcon><PlusIcon /></NIcon>
              </template>
              {{ i18n.t("sessions.new") }}
            </NButton>
            <NButton text type="primary" @click="store.addDemoSessions()">
              {{ i18n.t("sessions.addDemo") }}
            </NButton>
            <NText depth="3" class="session-list__note">{{ i18n.t("sessions.demoNote") }}</NText>
          </NFlex>
        </template>
      </NEmpty>
    </NFlex>

    <NFlex v-else class="session-list__content" vertical :size="32">
      <NFlex justify="space-between" align="center" :size="12">
        <NH2 class="session-list__title">{{ i18n.t("sessions.title") }}</NH2>
        <NButton v-if="!archived" type="primary" @click="openForm">
          <template #icon>
            <NIcon><PlusIcon /></NIcon>
          </template>
          {{ i18n.t("sessions.new") }}
        </NButton>
      </NFlex>

      <section v-if="active.length > 0" aria-labelledby="session-group-active">
        <NFlex align="center" :size="8" class="session-list__group">
          <NH3 id="session-group-active" class="session-list__group-title">
            {{ i18n.t("sessions.active") }}
          </NH3>
          <NTag size="small" round :bordered="false">{{ active.length }}</NTag>
        </NFlex>
        <ul class="session-list__grid">
          <li v-for="view in active" :key="view.session.id">
            <ActiveSessionCard :data="view" @open="emit('open', view.session.id)" />
          </li>
        </ul>
      </section>

      <section v-if="completed.length > 0" aria-labelledby="session-group-completed">
        <NFlex align="center" :size="8" class="session-list__group">
          <NH3 id="session-group-completed" class="session-list__group-title">
            {{ i18n.t("sessions.completed") }}
          </NH3>
          <NTag size="small" round :bordered="false">{{ completed.length }}</NTag>
        </NFlex>
        <CompletedSessions :sessions="completed" @open="(id: string) => emit('open', id)" />
      </section>
    </NFlex>

    <SessionForm v-model:show="showForm" @created="onCreated" />
  </div>
</template>

<style scoped>
.session-list {
  container-type: inline-size;
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

.session-list__content {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
}

.session-list__empty {
  flex: 1;
}

.session-list__note {
  max-width: 36ch;
  text-align: center;
  font-size: 12px;
}

.session-list__title {
  margin: 0;
}

.session-list__group {
  margin-bottom: 12px;
}

.session-list__group-title {
  margin: 0;
  font-size: 15px;
}

.session-list__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
