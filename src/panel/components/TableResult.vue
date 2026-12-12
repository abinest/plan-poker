<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { PartyPopperIcon, RotateCcwIcon } from "@lucide/vue";
import { NButton, NFlex, NIcon, NText, useThemeVars } from "naive-ui";
import { computed } from "vue";

import { type Card, type SessionView, summarize } from "../../shared/poker-model";
import { useDeckLabels } from "../composables/use-deck-labels";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

import PokerCard from "./PokerCard.vue";

/**
 * What lies on the table after reveal: every card that got a vote, in deck order, with its count,
 * the most voted ones standing out. The moderator records the estimate by picking any of them that
 * is a regular card, or votes the item again or skips it.
 */
const props = defineProps<{
  data: SessionView;
  canModerate: boolean;
  /** The card every vote agrees on, if they do. */
  consensus: Card | null;
}>();
/** An action was sent. The parent waits for it: the answer may remove this component first. */
const emit = defineEmits<{ sent: [result: Promise<boolean>] }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const { cardName } = useDeckLabels();
const theme = useThemeVars();

const session = computed(() => props.data.session);
const summary = computed(() => summarize(session.value.deck, props.data.revealedVotes ?? {}));
const average = computed(
  () =>
    summary.value.average?.toLocaleString(i18n.locale.value, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) ?? null,
);

function votes(count: number): string {
  return count === 1 ? i18n.t("reveal.voteOne") : i18n.t("reveal.voteMany", { count });
}

const isMost = (card: Card) => summary.value.mostVoted.includes(card);
/** "?" and coffee are not estimates. */
const canSave = (card: Card) => session.value.deck.cards.includes(card);
const anyToSave = computed(() => summary.value.distribution.some((entry) => canSave(entry.card)));

/** The cards on the table are turned over once the members' cards have been. */
const delay = computed(() => `${Math.min(session.value.participants.length * 90, 720) + 150}ms`);

function save(card: Card) {
  emit("sent", store.dispatch("/vote/estimate", { card }, `estimate:${card}`));
}

function voteAgain() {
  emit("sent", store.dispatch("/vote/restart", {}));
}

function skip() {
  emit("sent", store.dispatch("/vote/skip", {}));
}
</script>

<template>
  <div class="table-result" aria-live="polite">
    <NFlex v-if="consensus !== null" align="center" :size="6" :wrap="false">
      <NIcon :size="20"><PartyPopperIcon /></NIcon>
      <NText strong>{{ i18n.t("reveal.consensus", { card: cardName(consensus) }) }}</NText>
    </NFlex>

    <NText v-if="summary.distribution.length === 0" depth="3">
      {{ i18n.t("reveal.noVotes") }}
    </NText>
    <ul v-else class="table-result__cards" :aria-label="i18n.t('reveal.distribution')">
      <li
        v-for="entry in summary.distribution"
        :key="entry.card"
        class="table-result__flip"
        :style="{ '--delay': delay }"
      >
        <NButton
          v-if="canModerate && canSave(entry.card)"
          text
          class="table-result__pick"
          :loading="store.isPending(`estimate:${entry.card}`)"
          :aria-label="
            i18n.t('reveal.saveCard', { card: cardName(entry.card), votes: votes(entry.count) })
          "
          @click="save(entry.card)"
        >
          <PokerCard
            size="large"
            :tone="isMost(entry.card) ? 'strong' : 'muted'"
            :value="entry.card"
            :footer="votes(entry.count)"
          />
        </NButton>
        <PokerCard
          v-else
          size="large"
          :tone="isMost(entry.card) ? 'strong' : 'muted'"
          :value="entry.card"
          :footer="votes(entry.count)"
          :label="`${cardName(entry.card)}: ${votes(entry.count)}`"
        />
      </li>
    </ul>

    <NText v-if="canModerate" depth="3" class="table-result__hint">
      {{ i18n.t(anyToSave ? "reveal.pickHint" : "reveal.nothingToSave") }}
    </NText>
    <NText v-if="average !== null" depth="2"> {{ i18n.t("reveal.average") }}: {{ average }} </NText>

    <NFlex v-if="canModerate" justify="center" :size="8">
      <NButton
        size="small"
        secondary
        :loading="store.isPending('/vote/restart')"
        @click="voteAgain"
      >
        <template #icon>
          <NIcon><RotateCcwIcon /></NIcon>
        </template>
        {{ i18n.t("reveal.again") }}
      </NButton>
      <NButton size="small" quaternary :loading="store.isPending('/vote/skip')" @click="skip">
        {{ i18n.t("voting.skip") }}
      </NButton>
    </NFlex>
  </div>
</template>

<style scoped>
.table-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.table-result__cards {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin: 0;
  padding: 4px 0 0;
  list-style: none;
}

.table-result__flip {
  display: inline-flex;
  animation: table-result-flip 420ms cubic-bezier(0.16, 1, 0.3, 1) var(--delay) both;
}

.table-result__pick {
  border-radius: 8px;
  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.table-result__pick:hover {
  transform: translateY(-4px);
}

.table-result__pick:focus-visible {
  outline: 2px solid v-bind("theme.primaryColor");
  outline-offset: 3px;
}

.table-result__hint {
  font-size: 12px;
}

@keyframes table-result-flip {
  from {
    transform: perspective(300px) rotateY(90deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .table-result__flip {
    animation: none;
  }

  .table-result__pick {
    transition: none;
  }
}
</style>
