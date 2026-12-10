<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { ArrowLeftIcon } from "@lucide/vue";
import { NButton, NFlex, NGi, NGrid, NIcon, NPageHeader, NPopconfirm, NTag, NText } from "naive-ui";
import { computed, nextTick, ref } from "vue";

import { type Role, type SessionView, deckCards } from "../../shared/poker-model";
import { type FocusTarget, focusElement } from "../composables/focus";
import { useDeckLabels } from "../composables/use-deck-labels";
import { useMembers } from "../composables/use-members";
import { type en } from "../i18n";
import { injectRoomStore, nowIso } from "../store/room-store";

import ItemList from "./ItemList.vue";
import ParticipantList from "./ParticipantList.vue";

const props = defineProps<{ data: SessionView; archived: boolean }>();
const emit = defineEmits<{ back: [] }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const members = useMembers();
const { deckName, cardName } = useDeckLabels();

const session = computed(() => props.data.session);
const participant = computed(() => props.data.viewer.participant);
const isModerator = computed(() => props.data.viewer.isModerator);
/** Nothing can be changed in a completed session or an archived room. */
const readonly = computed(() => session.value.status === "completed" || props.archived);

const subtitle = computed(() =>
  [
    `${deckName(session.value.deck.preset)} (${deckCards(session.value.deck).map(cardName).join(" ")})`,
    i18n.t("session.moderator", { name: members.name(session.value.moderatorId) }),
  ].join(" · "),
);

function join() {
  store.dispatch({ type: "join", sessionId: session.value.id });
}

function leave() {
  store.dispatch({ type: "leave", sessionId: session.value.id });
}

function setRole(role: Role) {
  store.dispatch({ type: "setRole", sessionId: session.value.id, userId: store.me, role });
}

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
  <NFlex vertical :size="20">
    <NPageHeader>
      <template #avatar>
        <NButton quaternary circle :aria-label="i18n.t('session.back')" @click="emit('back')">
          <template #icon>
            <NIcon><ArrowLeftIcon /></NIcon>
          </template>
        </NButton>
      </template>
      <template #title>
        <NFlex align="center" :size="8">
          <h2 class="session-view__title">{{ session.title }}</h2>
          <NTag v-if="session.status === 'completed'" size="small">
            {{ i18n.t("session.completed") }}
          </NTag>
        </NFlex>
      </template>
      <template #subtitle>
        <NText depth="3">{{ subtitle }}</NText>
      </template>
      <template v-if="!readonly" #extra>
        <NFlex :size="8" justify="end">
          <NButton v-if="!participant" type="primary" @click="join">
            {{ i18n.t("session.join") }}
          </NButton>
          <template v-else>
            <NButton v-if="participant.role === 'voter'" secondary @click="setRole('observer')">
              {{ i18n.t("session.observe") }}
            </NButton>
            <NButton v-else secondary @click="setRole('voter')">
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
              <NButton ref="endButton" type="error" ghost>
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
      </template>
    </NPageHeader>

    <NGrid responsive="self" cols="1 720:3" :x-gap="24" :y-gap="24">
      <NGi span="1 720:1">
        <ItemList :data="data" :readonly="readonly" />
      </NGi>
      <NGi span="1 720:2">
        <!-- The active item, cards and reveal come in tasks 7.1 to 7.3. -->
        <ParticipantList :data="data" :readonly="readonly" />
      </NGi>
    </NGrid>
  </NFlex>
</template>

<style scoped>
.session-view__title {
  margin: 0;
  font-size: 18px;
}
</style>
