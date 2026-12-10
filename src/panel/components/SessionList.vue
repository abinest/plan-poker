<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { PlusIcon, SpadeIcon } from "@lucide/vue";
import {
  NAvatar,
  NButton,
  NEmpty,
  NFlex,
  NH2,
  NIcon,
  NList,
  NListItem,
  NTag,
  NText,
  NThing,
} from "naive-ui";
import { computed, ref } from "vue";

import { type Session, sessionTotals } from "../../shared/poker-model";
import { useDeckLabels } from "../composables/use-deck-labels";
import { useMembers } from "../composables/use-members";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

import SessionForm from "./SessionForm.vue";

defineProps<{ archived: boolean }>();
const emit = defineEmits<{ open: [sessionId: string] }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const members = useMembers();
const { deckName } = useDeckLabels();

const showForm = ref(false);
const AVATAR_LIMIT = 4;

const sessions = computed(() => store.state.value.sessions);
const active = computed(() => sessions.value.filter((session) => session.status === "open"));
const completed = computed(() =>
  sessions.value
    .filter((session) => session.status === "completed")
    .sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? "")),
);

const groups = computed(() =>
  [
    { key: "active", label: i18n.t("sessions.active"), sessions: active.value },
    { key: "completed", label: i18n.t("sessions.completed"), sessions: completed.value },
  ].filter((group) => group.sessions.length > 0),
);

const dateFormat = computed(
  () => new Intl.DateTimeFormat(i18n.locale.value, { dateStyle: "medium" }),
);

function itemCountText(count: number): string {
  return count === 1 ? i18n.t("sessions.itemOne") : i18n.t("sessions.itemMany", { count });
}

/** The muted facts under a session title. */
function facts(session: Session): string[] {
  const totals = sessionTotals(session);
  if (session.status === "open") {
    return [
      totals.itemCount === 0
        ? i18n.t("sessions.noItems")
        : i18n.t("sessions.estimatedOf", {
            estimated: totals.estimatedCount,
            total: totals.itemCount,
          }),
    ];
  }
  const result = [itemCountText(totals.itemCount)];
  if (totals.total !== null) result.push(i18n.t("sessions.total", { total: totals.total }));
  if (session.endedAt) {
    result.push(
      i18n.t("sessions.endedOn", { date: dateFormat.value.format(new Date(session.endedAt)) }),
    );
  }
  return result;
}

function participantsLabel(session: Session): string {
  const names = session.participants.map((participant) => members.name(participant.userId));
  return i18n.t("sessions.participantsLabel", { names: names.join(", ") });
}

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

    <NFlex v-else class="session-list__content" vertical :size="24">
      <NFlex justify="space-between" align="center" :wrap="false">
        <NH2 class="session-list__title">{{ i18n.t("sessions.title") }}</NH2>
        <NButton v-if="!archived" type="primary" @click="openForm">
          <template #icon>
            <NIcon><PlusIcon /></NIcon>
          </template>
          {{ i18n.t("sessions.new") }}
        </NButton>
      </NFlex>

      <section
        v-for="group in groups"
        :key="group.key"
        :aria-labelledby="`session-group-${group.key}`"
      >
        <NList bordered hoverable clickable>
          <template #header>
            <NText :id="`session-group-${group.key}`" strong>
              {{ group.label }}
              <NText depth="3">· {{ group.sessions.length }}</NText>
            </NText>
          </template>

          <NListItem
            v-for="session in group.sessions"
            :key="session.id"
            @click="emit('open', session.id)"
          >
            <NThing>
              <template #header>
                <NButton
                  text
                  class="session-list__name"
                  :aria-label="i18n.t('sessions.open', { title: session.title })"
                  @click.stop="emit('open', session.id)"
                >
                  {{ session.title }}
                </NButton>
              </template>
              <template #header-extra>
                <NTag size="small" :bordered="false">{{ deckName(session.deck.preset) }}</NTag>
              </template>
              <template #description>
                <NText depth="3">{{ facts(session).join(" · ") }}</NText>
              </template>
            </NThing>

            <template v-if="session.status === 'open'" #suffix>
              <NFlex
                role="group"
                :aria-label="participantsLabel(session)"
                :size="4"
                :wrap="false"
                align="center"
              >
                <NAvatar
                  v-for="participant in session.participants.slice(0, AVATAR_LIMIT)"
                  :key="participant.userId"
                  round
                  size="small"
                  aria-hidden="true"
                >
                  {{ members.initials(participant.userId) }}
                </NAvatar>
                <NAvatar
                  v-if="session.participants.length > AVATAR_LIMIT"
                  round
                  size="small"
                  aria-hidden="true"
                >
                  {{
                    i18n.t("sessions.participantMore", {
                      count: session.participants.length - AVATAR_LIMIT,
                    })
                  }}
                </NAvatar>
              </NFlex>
            </template>
          </NListItem>
        </NList>
      </section>
    </NFlex>

    <SessionForm v-model:show="showForm" @created="onCreated" />
  </div>
</template>

<style scoped>
.session-list {
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

.session-list__content {
  max-width: 880px;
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

.session-list__name {
  font-size: 15px;
  font-weight: 600;
}
</style>
