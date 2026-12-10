<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { CrownIcon } from "@lucide/vue";
import {
  NAvatar,
  NButton,
  NCard,
  NFlex,
  NIcon,
  NProgress,
  NTag,
  NText,
  useThemeVars,
} from "naive-ui";
import { computed } from "vue";

import { type SessionView, sessionTotals } from "../../shared/poker-model";
import { useAvatarStyle } from "../composables/use-avatar-style";
import { useMembers } from "../composables/use-members";
import { type en } from "../i18n";

import PokerCard from "./PokerCard.vue";

/** One open session as the list shows it: what is happening in it right now, and who is there. */
const props = defineProps<{ data: SessionView }>();
const emit = defineEmits<{ open: [] }>();

const i18n = usePluginI18n<typeof en>();
const members = useMembers();
const theme = useThemeVars();
const { avatarStyle } = useAvatarStyle();

const AVATAR_LIMIT = 4;

const session = computed(() => props.data.session);
const item = computed(() => props.data.activeItem);
const totals = computed(() => sessionTotals({ ...session.value, votes: {} }));
const progress = computed(() =>
  totals.value.itemCount === 0
    ? 0
    : Math.round((totals.value.estimatedCount / totals.value.itemCount) * 100),
);

const voters = computed(() => session.value.participants.filter((p) => p.role === "voter"));
const votedCount = computed(
  () => voters.value.filter((p) => props.data.votedIds.includes(p.userId)).length,
);

/** The line for a session with no item being voted. */
const idleText = computed(() => {
  if (totals.value.itemCount === 0) return i18n.t("sessions.noItems");
  const open = session.value.items.some((candidate) => candidate.status === "pending");
  return i18n.t(open ? "sessions.waiting" : "sessions.allDone");
});

const participantsLabel = computed(() =>
  i18n.t("sessions.participantsLabel", {
    names: session.value.participants.map((p) => members.name(p.userId)).join(", "),
  }),
);
</script>

<template>
  <NCard hoverable class="session-card" content-class="session-card__content" @click="emit('open')">
    <NFlex vertical :size="14" class="session-card__body">
      <NFlex justify="space-between" align="flex-start" :wrap="false" :size="8">
        <NButton
          text
          class="session-card__title"
          :aria-label="i18n.t('sessions.open', { title: session.title })"
          @click.stop="emit('open')"
        >
          {{ session.title }}
        </NButton>
      </NFlex>

      <div class="session-card__now">
        <template v-if="item">
          <NFlex align="center" :size="8">
            <NTag
              size="small"
              round
              :bordered="false"
              :type="item.status === 'revealed' ? 'warning' : 'info'"
            >
              {{ i18n.t(`items.status.${item.status === "revealed" ? "revealed" : "voting"}`) }}
            </NTag>
            <NText v-if="item.status === 'voting'" depth="3">
              {{ i18n.t("participants.votedCount", { voted: votedCount, total: voters.length }) }}
            </NText>
          </NFlex>
          <NText class="session-card__item">{{ item.title }}</NText>
          <NFlex v-if="item.status === 'voting'" :size="4">
            <PokerCard
              v-for="voter in voters"
              :key="voter.userId"
              size="mini"
              :face="data.votedIds.includes(voter.userId) ? 'down' : 'empty'"
              tone="primary"
            />
          </NFlex>
        </template>
        <NText v-else depth="3">{{ idleText }}</NText>
      </div>

      <NFlex v-if="totals.itemCount > 0" vertical :size="4">
        <NProgress
          type="line"
          :percentage="progress"
          :height="6"
          :show-indicator="false"
          aria-hidden="true"
        />
        <NText depth="3" class="session-card__small">
          {{
            i18n.t("sessions.estimatedOf", {
              estimated: totals.estimatedCount,
              total: totals.itemCount,
            })
          }}
        </NText>
      </NFlex>

      <NFlex justify="space-between" align="center" :size="8" class="session-card__footer">
        <NFlex role="group" :aria-label="participantsLabel" :size="0" :wrap="false" align="center">
          <NAvatar
            v-for="participant in session.participants.slice(0, AVATAR_LIMIT)"
            :key="participant.userId"
            round
            :size="28"
            class="session-card__avatar"
            :style="
              avatarStyle(
                participant.userId === session.moderatorId ? 'moderator' : participant.role,
              )
            "
            aria-hidden="true"
          >
            {{ members.initials(participant.userId) }}
          </NAvatar>
          <NAvatar
            v-if="session.participants.length > AVATAR_LIMIT"
            round
            :size="28"
            class="session-card__avatar"
            aria-hidden="true"
          >
            {{
              i18n.t("sessions.participantMore", {
                count: session.participants.length - AVATAR_LIMIT,
              })
            }}
          </NAvatar>
        </NFlex>
        <NFlex align="center" :size="4" :wrap="false">
          <NIcon :size="14" :color="theme.infoColor" aria-hidden="true">
            <CrownIcon />
          </NIcon>
          <NText depth="3" class="session-card__small">
            {{ i18n.t("session.moderator", { name: members.name(session.moderatorId) }) }}
          </NText>
        </NFlex>
      </NFlex>
    </NFlex>
  </NCard>
</template>

<style scoped>
.session-card {
  cursor: pointer;
  height: 100%;
}

.session-card:focus-within {
  border-color: v-bind("theme.primaryColor");
}

.session-card__body {
  height: 100%;
}

.session-card__title {
  min-width: 0;
  font-size: 16px;
  font-weight: 600;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
}

.session-card__now {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 72px;
}

.session-card__item {
  overflow-wrap: anywhere;
}

.session-card__small {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.session-card__footer {
  margin-top: auto;
}

.session-card__avatar {
  box-shadow: 0 0 0 2px v-bind("theme.cardColor");
}

.session-card__avatar + .session-card__avatar {
  margin-left: -6px;
}
</style>

<style>
/* The card body fills the grid row so footers line up. Unscoped: NCard owns this element. */
.session-card__content {
  flex: 1;
}
</style>
