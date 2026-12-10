<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { useThemeVars } from "naive-ui";
import { computed, nextTick, ref } from "vue";

import { type Participant, type Role, type SessionView } from "../../shared/poker-model";
import { focusElement } from "../composables/focus";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

import TableSeat from "./TableSeat.vue";

/**
 * The members in one row behind a table, the moderator first and the observers last, each with
 * their card on it. The default slot is what lies in the middle of the table.
 */
const props = defineProps<{ data: SessionView; readonly: boolean; celebrate?: boolean }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const theme = useThemeVars();

const session = computed(() => props.data.session);
const canManage = computed(() => props.data.viewer.isModerator && !props.readonly);

/** The moderator first, even as an observer; then the voters, then the observers. */
const seats = computed(() => {
  const rank = (p: Participant) => {
    if (p.userId === session.value.moderatorId) return 0;
    return p.role === "voter" ? 1 : 2;
  };
  return [...session.value.participants].sort((a, b) => rank(a) - rank(b));
});

const root = ref<HTMLElement | null>(null);

async function setRole(participant: Participant, role: Role) {
  const { userId } = participant;
  const changed = await store.dispatch("/session/role", { userId, role }, `role:${userId}`);
  // The member moves to another place, so focus follows them to their new menu.
  if (changed) {
    await nextTick();
    focusElement(root.value?.querySelector(`[data-seat-menu="${CSS.escape(userId)}"]`));
  }
}
</script>

<template>
  <div
    ref="root"
    :class="['poker-table', { 'poker-table--celebrate': celebrate }]"
    role="group"
    :aria-label="i18n.t('participants.title')"
    :style="{ '--felt': theme.primaryColor, '--surface': theme.cardColor }"
  >
    <div class="poker-table__scroll">
      <ul :class="['poker-table__row', { 'poker-table__row--crowded': seats.length > 10 }]">
        <TableSeat
          v-for="(participant, order) in seats"
          :key="participant.userId"
          :data="data"
          :participant="participant"
          :order="order"
          :can-manage="canManage"
          :pending="store.isPending(`role:${participant.userId}`)"
          :celebrate="celebrate"
          @set-role="(role: Role) => setRole(participant, role)"
        />
      </ul>
    </div>
    <div class="poker-table__felt">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.poker-table {
  --edge: color-mix(in srgb, var(--felt) 35%, var(--surface));
  --top: color-mix(in srgb, var(--felt) 10%, var(--surface));
}

.poker-table--celebrate {
  --edge: var(--felt);
}

/* A crowded table scrolls sideways instead of breaking the row. */
.poker-table__scroll {
  overflow-x: auto;
}

.poker-table__row {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: stretch;
  width: max-content;
  min-width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 8px 8px 0;
  list-style: none;
}

/* The table top: the far half lies under the cards, the near half holds the slot below. */
.poker-table__row::before {
  content: "";
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 68px;
  box-sizing: border-box;
  border: 2px solid var(--edge);
  border-bottom: 0;
  border-radius: 16px 16px 0 0;
  background: var(--top);
}

.poker-table__row > * {
  position: relative;
}

.poker-table__row--crowded > * {
  min-width: 58px;
}

.poker-table__felt {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  min-height: 96px;
  justify-content: center;
  padding: 4px 16px 16px;
  border: 2px solid var(--edge);
  border-top: 0;
  border-radius: 0 0 16px 16px;
  background: var(--top);
  text-align: center;
}
</style>
