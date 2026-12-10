<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { EyeIcon, SpadeIcon } from "@lucide/vue";
import { NButton, NCard, NFlex, NIcon, NTag, NText, useThemeVars } from "naive-ui";
import { computed, nextTick, ref } from "vue";

import { type SessionView, sessionTotals, summarize } from "../../shared/poker-model";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

import CardDeck from "./CardDeck.vue";
import ItemDescription from "./ItemDescription.vue";
import PokerTable from "./PokerTable.vue";
import TableResult from "./TableResult.vue";

const props = defineProps<{ data: SessionView; readonly: boolean }>();
defineExpose({ show });

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const theme = useThemeVars();

const session = computed(() => props.data.session);
const item = computed(() => props.data.activeItem);
const completed = computed(() => session.value.status === "completed");
const canModerate = computed(() => props.data.viewer.isModerator && !props.readonly);
const totals = computed(() => sessionTotals({ ...session.value, votes: {} }));
const noVotes = computed(() => props.data.votedIds.length === 0);

const previousEstimate = computed(() =>
  item.value?.before?.status === "estimated" ? item.value.before.estimate : null,
);

const waitingText = computed(() => {
  if (!canModerate.value) return i18n.t("voting.waiting");
  return i18n.t(session.value.items.length === 0 ? "voting.addFirst" : "voting.pick");
});

const votedCount = computed(() => {
  const voters = session.value.participants.filter((p) => p.role === "voter");
  return i18n.t("participants.votedCount", {
    voted: voters.filter((p) => props.data.votedIds.includes(p.userId)).length,
    total: voters.length,
  });
});

const summary = computed(() => summarize(session.value.deck, props.data.revealedVotes ?? {}));
/** The card every vote agrees on; one vote alone is no agreement, nor is "?" or coffee. */
const consensus = computed(() => {
  const [only, ...others] = summary.value.distribution;
  if (item.value?.status !== "revealed" || !only || others.length > 0 || only.count < 2) {
    return null;
  }
  return summary.value.mostVoted[0] ?? null;
});

const panel = ref<HTMLElement | null>(null);

/** Brings a vote that started further down the page into view and moves focus to it. */
function show() {
  void nextTick(() => {
    panel.value?.scrollIntoView({ block: "nearest" });
    panel.value?.focus({ preventScroll: true });
  });
}

/** The buttons of the previous state disappear, so focus stays on the panel. */
function focusPanel() {
  void nextTick(() => panel.value?.focus());
}

/** Moves focus to the panel once an action that removes its own button has succeeded. */
async function afterAction(sent: Promise<boolean>) {
  if (await sent) focusPanel();
}

function reveal() {
  void afterAction(store.dispatch("/vote/reveal", {}));
}

function skip() {
  void afterAction(store.dispatch("/vote/skip", {}));
}
</script>

<template>
  <section ref="panel" class="voting-panel" tabindex="-1" :aria-label="i18n.t('voting.label')">
    <NCard>
      <NFlex vertical :size="24">
        <NFlex v-if="completed" align="center">
          <h3 class="voting-panel__title">{{ i18n.t("voting.result") }}</h3>
        </NFlex>
        <NFlex v-else-if="item" vertical :size="8">
          <NFlex align="center" :size="10">
            <h3 class="voting-panel__title">{{ item.title }}</h3>
            <NTag
              size="small"
              round
              :bordered="false"
              :type="item.status === 'revealed' ? 'warning' : 'info'"
            >
              {{ i18n.t(`items.status.${item.status === "revealed" ? "revealed" : "voting"}`) }}
            </NTag>
          </NFlex>
          <NText v-if="previousEstimate !== null" depth="3">
            {{ i18n.t("voting.previous", { value: previousEstimate }) }}
          </NText>
          <ItemDescription v-if="item.description" :key="item.id" :text="item.description" />
        </NFlex>

        <PokerTable :data="data" :readonly="readonly" :celebrate="consensus !== null">
          <template v-if="completed">
            <NText class="voting-panel__big">
              {{
                i18n.t("voting.estimatedValue", {
                  estimated: totals.estimatedCount,
                  total: totals.itemCount,
                })
              }}
            </NText>
            <NText depth="3">{{ i18n.t("voting.estimated") }}</NText>
            <NText v-if="totals.total !== null" strong>
              {{ i18n.t("voting.total") }}: {{ totals.total }}
            </NText>
          </template>

          <template v-else-if="!item">
            <NIcon :size="32" :depth="3"><SpadeIcon /></NIcon>
            <NText depth="2">{{ waitingText }}</NText>
          </template>

          <template v-else-if="item.status === 'voting'">
            <NText strong aria-live="polite">{{ votedCount }}</NText>
            <template v-if="canModerate">
              <NButton
                type="primary"
                :disabled="noVotes"
                :loading="store.isPending('/vote/reveal')"
                @click="reveal"
              >
                <template #icon>
                  <NIcon><EyeIcon /></NIcon>
                </template>
                {{ i18n.t("voting.reveal") }}
              </NButton>
              <NText v-if="noVotes" depth="3" class="voting-panel__hint">
                {{ i18n.t("voting.firstVote") }}
              </NText>
              <NButton text size="small" :loading="store.isPending('/vote/skip')" @click="skip">
                {{ i18n.t("voting.skip") }}
              </NButton>
            </template>
          </template>

          <TableResult
            v-else
            :key="item.id"
            :data="data"
            :can-moderate="canModerate"
            :consensus="consensus"
            @sent="afterAction"
          />
        </PokerTable>

        <template v-if="item && item.status === 'voting' && !readonly">
          <CardDeck v-if="data.viewer.participant" :data="data" />
          <NText v-else depth="3" class="voting-panel__center">
            {{ i18n.t("voting.joinToVote") }}
          </NText>
        </template>
      </NFlex>
    </NCard>
  </section>
</template>

<style scoped>
.voting-panel:focus {
  outline: none;
}

.voting-panel:focus-visible {
  outline: 2px solid v-bind("theme.primaryColor");
  outline-offset: 2px;
}

.voting-panel__title {
  margin: 0;
  font-size: 20px;
  line-height: 1.35;
  text-wrap: balance;
  overflow-wrap: anywhere;
}

.voting-panel__big {
  font-size: 32px;
  font-weight: 700;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.voting-panel__hint {
  font-size: 12px;
}

.voting-panel__center {
  text-align: center;
}
</style>
