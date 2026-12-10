<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { EyeIcon, SpadeIcon } from "@lucide/vue";
import { NButton, NFlex, NIcon, NPopconfirm, NTag } from "naive-ui";
import { computed, nextTick, ref } from "vue";

import { type Role, type SessionView } from "../../shared/poker-model";
import { type FocusTarget, focusElement } from "../composables/focus";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

import ItemList from "./ItemList.vue";
import VotingPanel from "./VotingPanel.vue";

const props = defineProps<{ data: SessionView; archived: boolean }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();

const session = computed(() => props.data.session);
const participant = computed(() => props.data.viewer.participant);
const isModerator = computed(() => props.data.viewer.isModerator);
/** Nothing can be changed in a completed session or an archived room. */
const readonly = computed(() => session.value.status === "completed" || props.archived);

/** The key of the current member's own role switch, wherever its button is. */
const roleKey = computed(() => `role:${store.me}`);

function join() {
  void store.dispatch("/session/join", {});
}

function leave() {
  void store.dispatch("/session/leave", {});
}

function setRole(role: Role) {
  void store.dispatch("/session/role", { userId: store.me, role }, roleKey.value);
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
  void store.dispatch("/session/end", {});
}
</script>

<template>
  <div class="session-board">
    <header>
      <div class="session-board__bar">
        <NFlex align="center" :size="10" class="session-board__identity">
          <h2 class="session-board__title">{{ session.title }}</h2>
          <NTag v-if="session.status === 'completed'" size="small" round :bordered="false">
            {{ i18n.t("session.completed") }}
          </NTag>
        </NFlex>

        <NFlex v-if="!readonly" :size="8" align="center">
          <NButton
            v-if="!participant"
            type="primary"
            :loading="store.isPending('/session/join')"
            @click="join"
          >
            {{ i18n.t("session.join") }}
          </NButton>
          <template v-else>
            <NButton
              v-if="participant.role === 'voter'"
              secondary
              :loading="store.isPending(roleKey)"
              @click="setRole('observer')"
            >
              <template #icon>
                <NIcon><EyeIcon /></NIcon>
              </template>
              {{ i18n.t("session.observe") }}
            </NButton>
            <NButton
              v-else
              secondary
              type="primary"
              :loading="store.isPending(roleKey)"
              @click="setRole('voter')"
            >
              <template #icon>
                <NIcon><SpadeIcon /></NIcon>
              </template>
              {{ i18n.t("session.vote") }}
            </NButton>
            <NButton
              v-if="!isModerator"
              quaternary
              :loading="store.isPending('/session/leave')"
              @click="leave"
            >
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
              <NButton
                ref="endButton"
                type="error"
                quaternary
                :loading="store.isPending('/session/end')"
              >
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
.session-board {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.session-board__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  width: 100%;
}

.session-board__identity {
  min-width: 0;
}

.session-board__title {
  margin: 0;
  font-size: 22px;
  line-height: 1.3;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
</style>
