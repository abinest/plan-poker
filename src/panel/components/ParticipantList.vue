<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { CheckIcon, CrownIcon, EllipsisIcon, EyeIcon } from "@lucide/vue";
import {
  NAvatar,
  NButton,
  NDropdown,
  type DropdownOption,
  NFlex,
  NIcon,
  NList,
  NListItem,
  NTag,
  NText,
  NTooltip,
  useThemeVars,
} from "naive-ui";
import { computed } from "vue";

import { type Participant, type Role, type SessionView } from "../../shared/poker-model";
import { useMembers } from "../composables/use-members";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

const props = defineProps<{ data: SessionView; readonly: boolean }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const members = useMembers();
const theme = useThemeVars();

const session = computed(() => props.data.session);
const voters = computed(() => session.value.participants.filter((p) => p.role === "voter"));
/**
 * The moderator always first, even as an observer; then voters, then observers, each in the order
 * they joined.
 */
const participants = computed(() => {
  const rank = (p: Participant) => {
    if (p.userId === session.value.moderatorId) return 0;
    return p.role === "voter" ? 1 : 2;
  };
  return [...session.value.participants].sort((a, b) => rank(a) - rank(b));
});
const status = computed(() => props.data.activeItem?.status ?? null);
const voted = computed(() => new Set(props.data.votedIds));
const votedCount = computed(() => voters.value.filter((p) => voted.value.has(p.userId)).length);
const canManage = computed(() => props.data.viewer.isModerator && !props.readonly);

/** The voting progress while an item is active, otherwise how many people are here. */
const count = computed(() =>
  status.value === null
    ? String(participants.value.length)
    : i18n.t("participants.votedCount", { voted: votedCount.value, total: voters.value.length }),
);

/** What a voter has done on the active item; the value is never shown here. */
function voteState(participant: Participant): "voted" | "waiting" | "noVote" | null {
  if (participant.role !== "voter" || status.value === null) return null;
  if (voted.value.has(participant.userId)) return "voted";
  return status.value === "voting" ? "waiting" : "noVote";
}

/** The moderator switches their own role from the header, so their row has no menu. */
function hasMenu(participant: Participant): boolean {
  return canManage.value && !members.isMe(participant.userId);
}

function options(participant: Participant): DropdownOption[] {
  return participant.role === "voter"
    ? [{ key: "observer", label: i18n.t("participants.makeObserver") }]
    : [{ key: "voter", label: i18n.t("participants.makeVoter") }];
}

function setRole(participant: Participant, role: Role) {
  store.dispatch({
    type: "setRole",
    sessionId: session.value.id,
    userId: participant.userId,
    role,
  });
}
</script>

<template>
  <section aria-labelledby="participant-list-title">
    <NList bordered size="small">
      <template #header>
        <NFlex justify="space-between" :size="8">
          <NText id="participant-list-title" strong>{{ i18n.t("participants.title") }}</NText>
          <NText depth="3" aria-live="polite">{{ count }}</NText>
        </NFlex>
      </template>

      <NListItem v-for="participant in participants" :key="participant.userId">
        <NFlex align="center" justify="space-between" :wrap="false" :size="8">
          <NFlex align="center" :wrap="false" :size="8">
            <NAvatar round size="small" aria-hidden="true">
              {{ members.initials(participant.userId) }}
            </NAvatar>
            <NText
              :style="
                participant.role === 'observer' ? { color: theme.infoColorPressed } : undefined
              "
            >
              {{ members.name(participant.userId) }}
            </NText>
            <NTooltip v-if="participant.userId === session.moderatorId">
              <template #trigger>
                <span
                  class="participant-list__mark"
                  role="img"
                  :aria-label="i18n.t('participants.moderator')"
                >
                  <NIcon :size="16" :color="theme.warningColorPressed"><CrownIcon /></NIcon>
                </span>
              </template>
              {{ i18n.t("participants.moderator") }}
            </NTooltip>
            <NTooltip v-if="participant.role === 'observer'">
              <template #trigger>
                <span
                  class="participant-list__mark"
                  role="img"
                  :aria-label="i18n.t('participants.observer')"
                >
                  <NIcon :size="16" :color="theme.infoColorPressed"><EyeIcon /></NIcon>
                </span>
              </template>
              {{ i18n.t("participants.observer") }}
            </NTooltip>
          </NFlex>
          <NFlex align="center" :wrap="false" :size="4">
            <NTag
              v-if="voteState(participant)"
              size="small"
              :bordered="false"
              :type="voteState(participant) === 'voted' ? 'success' : 'default'"
            >
              <template v-if="voteState(participant) === 'voted'" #icon>
                <NIcon><CheckIcon /></NIcon>
              </template>
              {{ i18n.t(`participants.${voteState(participant)!}`) }}
            </NTag>
            <NDropdown
              v-if="hasMenu(participant)"
              trigger="click"
              :options="options(participant)"
              @select="(key: Role) => setRole(participant, key)"
            >
              <NButton
                quaternary
                circle
                size="small"
                :aria-label="
                  i18n.t('participants.actions', { name: members.name(participant.userId) })
                "
              >
                <template #icon>
                  <NIcon><EllipsisIcon /></NIcon>
                </template>
              </NButton>
            </NDropdown>
          </NFlex>
        </NFlex>
      </NListItem>
    </NList>
  </section>
</template>

<style scoped>
.participant-list__mark {
  display: inline-flex;
}
</style>
