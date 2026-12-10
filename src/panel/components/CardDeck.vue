<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { CoffeeIcon } from "@lucide/vue";
import { NAlert, NButton, NFlex, NIcon, NText } from "naive-ui";
import { computed } from "vue";

import { type Card, type SessionView, COFFEE_CARD, deckCards } from "../../shared/poker-model";
import { useDeckLabels } from "../composables/use-deck-labels";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

/** Shown to participants only; members who have not joined see no cards. */
const props = defineProps<{ data: SessionView }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const { cardName } = useDeckLabels();

const session = computed(() => props.data.session);
const participant = computed(() => props.data.viewer.participant);
const cards = computed(() => deckCards(session.value.deck));

const pickText = computed(() =>
  props.data.myVote === null
    ? i18n.t("cards.pick")
    : i18n.t("cards.picked", { card: cardName(props.data.myVote) }),
);

const roleKey = computed(() => `role:${store.me}`);

/** Picking the marked card again takes the vote back. */
function pick(card: Card) {
  const next = props.data.myVote === card ? null : card;
  void store.dispatch("/vote/cast", { card: next }, `card:${card}`);
}

function becomeVoter() {
  void store.dispatch("/session/role", { userId: store.me, role: "voter" }, roleKey.value);
}
</script>

<template>
  <NAlert v-if="participant?.role === 'observer'" type="info" :show-icon="false">
    <NFlex align="center" justify="space-between" :size="12">
      <NText>{{ i18n.t("cards.observing") }}</NText>
      <NButton size="small" :loading="store.isPending(roleKey)" @click="becomeVoter">
        {{ i18n.t("session.vote") }}
      </NButton>
    </NFlex>
  </NAlert>

  <NFlex v-else-if="participant?.role === 'voter'" vertical :size="12">
    <NFlex
      role="group"
      :aria-label="i18n.t('cards.label')"
      :size="10"
      justify="center"
      class="card-deck__hand"
    >
      <NButton
        v-for="card in cards"
        :key="card"
        :class="['card-deck__card', { 'card-deck__card--picked': data.myVote === card }]"
        :type="data.myVote === card ? 'primary' : 'default'"
        :aria-pressed="data.myVote === card"
        :aria-label="cardName(card)"
        :loading="store.isPending(`card:${card}`)"
        @click="pick(card)"
      >
        <NIcon v-if="card === COFFEE_CARD" :size="22"><CoffeeIcon /></NIcon>
        <template v-else>{{ card }}</template>
      </NButton>
    </NFlex>
    <NText depth="3" aria-live="polite" class="card-deck__pick">{{ pickText }}</NText>
  </NFlex>
</template>

<style scoped>
.card-deck__pick {
  text-align: center;
}

/* Room above the cards for the picked one to lift into. */
.card-deck__hand {
  padding-top: 6px;
}

.card-deck__card {
  min-width: 56px;
  height: 80px;
  border-radius: 8px;
  font-size: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.card-deck__card:hover {
  transform: translateY(-3px);
}

.card-deck__card--picked,
.card-deck__card--picked:hover {
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .card-deck__card {
    transition: none;
  }
}
</style>
