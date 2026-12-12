<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { CrownIcon, EllipsisIcon, EyeIcon } from "@lucide/vue";
import {
  NButton,
  NDropdown,
  type DropdownOption,
  NIcon,
  NText,
  NTooltip,
  useThemeVars,
} from "naive-ui";
import { computed } from "vue";

import { type Participant, type Role, type SessionView } from "../../shared/poker-model";
import { useAvatarStyle } from "../composables/use-avatar-style";
import { useDeckLabels } from "../composables/use-deck-labels";
import { useMembers } from "../composables/use-members";
import { type en } from "../i18n";

import MemberAvatar from "./MemberAvatar.vue";
import PokerCard from "./PokerCard.vue";

/**
 * One member at the table: avatar and name behind it, their card on it. The card is an empty slot
 * while they think, lands face down when they vote and turns over on reveal. An observer has an eye
 * where the card would be.
 */
const props = defineProps<{
  data: SessionView;
  participant: Participant;
  /** Place in the row; the cards are dealt and turned in this order. */
  order: number;
  canManage: boolean;
  /** A change of this member's role is on its way. */
  pending?: boolean;
  /** Everyone picked the same card. */
  celebrate?: boolean;
}>();
const emit = defineEmits<{ setRole: [role: Role] }>();

const i18n = usePluginI18n<typeof en>();
const members = useMembers();
const { cardName } = useDeckLabels();
const { avatarStyle } = useAvatarStyle();
const theme = useThemeVars();

const userId = computed(() => props.participant.userId);
const name = computed(() => members.name(userId.value));
const isMe = computed(() => members.isMe(userId.value));
const isModerator = computed(() => userId.value === props.data.session.moderatorId);
const isObserver = computed(() => props.participant.role === "observer");

const avatarRole = computed(() => {
  if (isModerator.value) return "moderator";
  return isObserver.value ? "observer" : "voter";
});

const card = computed(() => {
  const status = props.data.activeItem?.status;
  if (isObserver.value || (status !== "voting" && status !== "revealed")) return null;
  const voted = props.data.votedIds.includes(userId.value);
  const value = props.data.revealedVotes?.[userId.value] ?? null;
  if (value !== null) {
    return {
      face: "up" as const,
      value,
      label: i18n.t("participants.card", { card: cardName(value) }),
    };
  }
  if (status === "revealed") {
    return { face: "empty" as const, value: "–", label: i18n.t("participants.noVote") };
  }
  return voted
    ? { face: "down" as const, value: null, label: i18n.t("participants.voted") }
    : { face: "empty" as const, value: null, label: i18n.t("participants.waiting") };
});

/** Your own card lands at once; the others follow one after another. */
const delay = computed(() =>
  isMe.value && card.value?.face === "down"
    ? "0ms"
    : `${props.order * Math.min(90, 720 / props.data.session.participants.length)}ms`,
);

/** The moderator switches their own role from the header, so their seat has no menu. */
const hasMenu = computed(() => props.canManage && !isMe.value);

const options = computed<DropdownOption[]>(() =>
  isObserver.value
    ? [{ key: "voter", label: i18n.t("participants.makeVoter") }]
    : [{ key: "observer", label: i18n.t("participants.makeObserver") }],
);
</script>

<template>
  <li class="table-seat">
    <div class="table-seat__person">
      <span class="table-seat__avatar">
        <MemberAvatar :user-id="userId" size="large" :style="avatarStyle(avatarRole)" />
        <NDropdown
          v-if="hasMenu"
          trigger="click"
          :options="options"
          @select="(key: Role) => emit('setRole', key)"
        >
          <NButton
            circle
            size="tiny"
            class="table-seat__menu"
            :loading="pending"
            :data-seat-menu="userId"
            :aria-label="i18n.t('participants.actions', { name })"
          >
            <template #icon>
              <NIcon><EllipsisIcon /></NIcon>
            </template>
          </NButton>
        </NDropdown>
      </span>
      <span class="table-seat__name">
        <NTooltip v-if="isModerator">
          <template #trigger>
            <span role="img" :aria-label="i18n.t('participants.moderator')">
              <NIcon :size="14" :color="theme.infoColor"><CrownIcon /></NIcon>
            </span>
          </template>
          {{ i18n.t("participants.moderator") }}
        </NTooltip>
        <NText :strong="isMe">{{ name }}</NText>
      </span>
    </div>

    <span class="table-seat__slot">
      <PokerCard
        v-if="card"
        :key="card.face"
        :class="[
          `table-seat__card--${card.face}`,
          { 'table-seat__card--hop': celebrate && card.face === 'up' },
        ]"
        :style="{ '--delay': delay }"
        :face="card.face"
        :value="card.value"
        :label="card.label"
        tone="primary"
      />
      <NTooltip v-else-if="isObserver">
        <template #trigger>
          <span class="table-seat__eye" role="img" :aria-label="i18n.t('participants.observer')">
            <NIcon :size="22" :color="theme.warningColor"><EyeIcon /></NIcon>
          </span>
        </template>
        {{ i18n.t("participants.observer") }}
      </NTooltip>
    </span>
  </li>
</template>

<style scoped>
.table-seat {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  min-width: 72px;
  max-width: 112px;
}

/* Grows so that every card lies on the same line, however long the names are. */
.table-seat__person {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0 4px 10px;
}

.table-seat__avatar {
  position: relative;
  display: inline-flex;
}

.table-seat__menu {
  position: absolute;
  top: -6px;
  right: -12px;
  width: 24px;
  height: 24px;
}

.table-seat__name {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  line-height: 1.3;
  text-align: center;
  overflow-wrap: anywhere;
}

.table-seat__eye {
  display: inline-flex;
}

/* The card's place on the table. */
.table-seat__slot {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 68px;
}

.table-seat__card--down {
  animation: table-seat-deal 380ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay) both;
}

.table-seat__card--up {
  animation: table-seat-flip 360ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay) both;
}

/* No backwards fill on the hop, so it does not override the flip before it starts. */
.table-seat__card--hop {
  animation:
    table-seat-flip 360ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay) both,
    table-seat-hop 520ms cubic-bezier(0.16, 1, 0.3, 1) calc(var(--delay) + 520ms);
}

@keyframes table-seat-deal {
  from {
    opacity: 0;
    transform: translateY(-30px) rotate(-16deg) scale(1.25);
  }
}

@keyframes table-seat-flip {
  from {
    transform: perspective(200px) rotateY(90deg);
  }
}

@keyframes table-seat-hop {
  40% {
    transform: translateY(-10px) rotate(4deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .table-seat__card--down,
  .table-seat__card--up,
  .table-seat__card--hop {
    animation: none;
  }
}
</style>
