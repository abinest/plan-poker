<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { ArrowLeftIcon, EyeIcon, SpadeIcon } from "@lucide/vue";
import { NButton, NFlex, NIcon, NPopconfirm, NTag } from "naive-ui";
import { computed, nextTick, ref } from "vue";

import { type Role, type SessionView } from "../../shared/poker-model";
import { type FocusTarget, focusElement } from "../composables/focus";
import { type en } from "../i18n";
import { injectRoomStore, nowIso } from "../store/room-store";

import ItemList from "./ItemList.vue";
import VotingPanel from "./VotingPanel.vue";

const props = defineProps<{ data: SessionView; archived: boolean }>();
const emit = defineEmits<{ back: [] }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();

const session = computed(() => props.data.session);
const participant = computed(() => props.data.viewer.participant);
const isModerator = computed(() => props.data.viewer.isModerator);
/** Nothing can be changed in a completed session or an archived room. */
const readonly = computed(() => session.value.status === "completed" || props.archived);

function join() {
  store.dispatch({ type: "join", sessionId: session.value.id });
}

function leave() {
  store.dispatch({ type: "leave", sessionId: session.value.id });
}

function setRole(role: Role) {
  store.dispatch({ type: "setRole", sessionId: session.value.id, userId: store.me, role });
}

const votingPanel = ref<InstanceType<typeof VotingPanel> | null>(null);

const confirmingEnd = ref(false);
const endButton = ref<FocusTarget>(null);
let focusedCancel = false;

function focusCancel(target: FocusTarget) {
  if (!target || focusedCancel) return;
  focusedCancel = true;
  void nextTick(() => focusElement(target));
}

function onConfirmToggle(show: boolean) {
  confirmingEnd.value = show;
  if (!show) focusedCancel = false;
}

function closeConfirm() {
  onConfirmToggle(false);
  focusElement(endButton.value);
}

function endSession() {
  onConfirmToggle(false);
  store.dispatch({ type: "endSession", sessionId: session.value.id, now: nowIso() });
}
</script>

<template>
  <div class="session-view">
    <header class="session-view__header">
      <NButton text size="small" class="session-view__back" @click="emit('back')">
        <template #icon>
          <NIcon><ArrowLeftIcon /></NIcon>
        </template>
        {{ i18n.t("session.back") }}
      </NButton>

      <div class="session-view__bar">
        <NFlex align="center" :size="10" class="session-view__identity">
          <h2 class="session-view__title">{{ session.title }}</h2>
          <NTag v-if="session.status === 'completed'" size="small" round :bordered="false">
            {{ i18n.t("session.completed") }}
          </NTag>
        </NFlex>

        <NFlex v-if="!readonly" :size="8" align="center">
          <NButton v-if="!participant" type="primary" @click="join">
            {{ i18n.t("session.join") }}
          </NButton>
          <template v-else>
            <NButton v-if="participant.role === 'voter'" secondary @click="setRole('observer')">
              <template #icon>
                <NIcon><EyeIcon /></NIcon>
              </template>
              {{ i18n.t("session.observe") }}
            </NButton>
            <NButton v-else secondary type="primary" @click="setRole('voter')">
              <template #icon>
                <NIcon><SpadeIcon /></NIcon>
              </template>
              {{ i18n.t("session.vote") }}
            </NButton>
            <NButton v-if="!isModerator" quaternary @click="leave">
              {{ i18n.t("session.leave") }}
            </NButton>
          </template>
          <NPopconfirm
            v-if="isModerator"
            :show="confirmingEnd"
            @update:show="onConfirmToggle"
            @clickoutside="onConfirmToggle(false)"
          >
            <template #trigger>
              <NButton ref="endButton" type="error" quaternary>
                {{ i18n.t("session.end") }}
              </NButton>
            </template>
            {{ i18n.t("session.endConfirm") }}
            <template #action>
              <NFlex :size="8" justify="end" @keydown.esc.stop="closeConfirm">
                <NButton :ref="focusCancel" size="small" @click="closeConfirm">
                  {{ i18n.t("session.cancel") }}
                </NButton>
                <NButton size="small" type="error" @click="endSession">
                  {{ i18n.t("session.end") }}
                </NButton>
              </NFlex>
            </template>
          </NPopconfirm>
        </NFlex>
      </div>
    </header>

    <VotingPanel ref="votingPanel" :data="data" :readonly="readonly" />
    <ItemList :data="data" :readonly="readonly" @vote-started="votingPanel?.show()" />
  </div>
</template>

<style scoped>
.session-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
}

.session-view__header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.session-view__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  width: 100%;
}

.session-view__identity {
  min-width: 0;
}

.session-view__title {
  margin: 0;
  font-size: 22px;
  line-height: 1.3;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
</style>
