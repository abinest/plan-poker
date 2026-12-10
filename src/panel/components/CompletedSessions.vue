<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { ChevronRightIcon } from "@lucide/vue";
import { NButton, NIcon, NTable, NText, useThemeVars } from "naive-ui";
import { computed } from "vue";

import { type Session, sessionTotals } from "../../shared/poker-model";
import { useDeckLabels } from "../composables/use-deck-labels";
import { type en } from "../i18n";

/** Past sessions as an aligned table; on a narrow room each row stacks with labelled values. */
const props = defineProps<{ sessions: Session[] }>();
const emit = defineEmits<{ open: [sessionId: string] }>();

const i18n = usePluginI18n<typeof en>();
const { deckName } = useDeckLabels();
const theme = useThemeVars();

const dateFormat = computed(
  () => new Intl.DateTimeFormat(i18n.locale.value, { dateStyle: "medium" }),
);

const rows = computed(() =>
  props.sessions.map((session) => {
    const totals = sessionTotals(session);
    return {
      id: session.id,
      title: session.title,
      deck: deckName(session.deck.preset),
      items: totals.itemCount,
      total: totals.total,
      ended: session.endedAt ? dateFormat.value.format(new Date(session.endedAt)) : "",
    };
  }),
);
</script>

<template>
  <NTable class="completed-table" :bordered="true" :single-line="true">
    <thead>
      <tr>
        <th scope="col">{{ i18n.t("sessions.columnSession") }}</th>
        <th scope="col" class="completed-table__number">{{ i18n.t("sessions.columnItems") }}</th>
        <th scope="col" class="completed-table__number">{{ i18n.t("sessions.columnPoints") }}</th>
        <th scope="col">{{ i18n.t("sessions.columnEnded") }}</th>
        <th class="completed-table__chevron" aria-hidden="true"></th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in rows"
        :key="row.id"
        class="completed-table__row"
        @click="emit('open', row.id)"
      >
        <td class="completed-table__session">
          <NButton
            text
            class="completed-table__title"
            :aria-label="i18n.t('sessions.open', { title: row.title })"
            @click.stop="emit('open', row.id)"
          >
            {{ row.title }}
          </NButton>
          <NText depth="3" class="completed-table__deck">{{ row.deck }}</NText>
        </td>
        <td class="completed-table__number" :data-label="i18n.t('sessions.columnItems')">
          {{ row.items }}
        </td>
        <td class="completed-table__number" :data-label="i18n.t('sessions.columnPoints')">
          <template v-if="row.total !== null">{{ row.total }}</template>
          <NText v-else depth="3" role="img" :aria-label="i18n.t('sessions.noTotal')">—</NText>
        </td>
        <td class="completed-table__date" :data-label="i18n.t('sessions.columnEnded')">
          {{ row.ended }}
        </td>
        <td class="completed-table__chevron" aria-hidden="true">
          <NIcon :depth="3"><ChevronRightIcon /></NIcon>
        </td>
      </tr>
    </tbody>
  </NTable>
</template>

<style scoped>
.completed-table__row {
  cursor: pointer;
}

.completed-table__row:hover td,
.completed-table__row:focus-within td {
  background-color: v-bind("theme.hoverColor");
}

.completed-table__title {
  display: block;
  font-weight: 600;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
}

.completed-table__deck {
  font-size: 12px;
}

.completed-table__number {
  width: 80px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.completed-table__date {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.completed-table__chevron {
  width: 24px;
}

@container (max-width: 560px) {
  .completed-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .completed-table__row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 10px 12px;
  }

  .completed-table__row td {
    padding: 0;
    border: 0;
    width: auto;
    text-align: left;
  }

  .completed-table__row .completed-table__session {
    width: 100%;
  }

  .completed-table__row td[data-label]::before {
    content: attr(data-label) ": ";
    opacity: 0.7;
  }

  .completed-table__row .completed-table__chevron {
    display: none;
  }
}
</style>
