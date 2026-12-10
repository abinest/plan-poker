<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import {
  NButton,
  NCheckbox,
  NFlex,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NTag,
  NText,
  useThemeVars,
} from "naive-ui";
import { computed, ref, watch } from "vue";

import {
  type CardError,
  type Deck,
  type DeckPreset,
  CUSTOM_DECK_MAX_CARDS,
  PRESET_CARDS,
  SESSION_TITLE_MAX_LENGTH,
  deckCards,
  presetDeck,
  validateCustomCard,
  validateDeck,
} from "../../shared/poker-model";
import { useDeckLabels } from "../composables/use-deck-labels";
import { type en } from "../i18n";
import { injectRoomStore, newId, nowIso } from "../store/room-store";

import PokerCard from "./PokerCard.vue";

const show = defineModel<boolean>("show", { required: true });
const emit = defineEmits<{ created: [sessionId: string] }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const { deckName, cardName } = useDeckLabels();
const theme = useThemeVars();

const title = ref("");
const preset = ref<DeckPreset>("fibonacci");
const customCards = ref<string[]>([]);
const draft = ref("");
const question = ref(true);
const coffee = ref(true);
const cardError = ref<CardError | null>(null);
const submitted = ref(false);

watch(show, (visible) => {
  if (!visible) return;
  title.value = "";
  preset.value = "fibonacci";
  customCards.value = [];
  draft.value = "";
  question.value = true;
  coffee.value = true;
  cardError.value = null;
  submitted.value = false;
});

const deck = computed<Deck>(() =>
  preset.value === "custom"
    ? {
        preset: "custom",
        cards: [...customCards.value],
        question: question.value,
        coffee: coffee.value,
      }
    : presetDeck(preset.value, { question: question.value, coffee: coffee.value }),
);
const deckError = computed(() => validateDeck(deck.value));
const titleMissing = computed(() => title.value.trim().length === 0);
const previewCards = computed(() => deckCards(deck.value));

const presets: { value: Exclude<DeckPreset, "custom">; cards: readonly string[] }[] = [
  { value: "fibonacci", cards: PRESET_CARDS.fibonacci },
  { value: "tshirt", cards: PRESET_CARDS.tshirt },
];

const cardFeedback = computed(() => {
  if (cardError.value) return i18n.t(`form.cardErrors.${cardError.value}`);
  if (submitted.value && deckError.value) return i18n.t(`form.deckErrors.${deckError.value}`);
  return i18n.t("form.cardHint");
});
const cardStatus = computed(() =>
  cardError.value || (submitted.value && deckError.value) ? "error" : undefined,
);

function addCard() {
  const check = validateCustomCard(customCards.value, draft.value);
  if (!check.ok) {
    cardError.value = check.error;
    return;
  }
  customCards.value = [...customCards.value, check.card];
  draft.value = "";
  cardError.value = null;
}

function removeCard(card: string) {
  customCards.value = customCards.value.filter((candidate) => candidate !== card);
}

function submit() {
  submitted.value = true;
  if (titleMissing.value || deckError.value) return;
  const id = newId();
  const created = store.dispatch({
    type: "createSession",
    id,
    title: title.value,
    deck: deck.value,
    now: nowIso(),
  });
  if (!created) return;
  show.value = false;
  emit("created", id);
}
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    :title="i18n.t('form.title')"
    :style="{ width: 'min(560px, calc(100vw - 32px))' }"
    :bordered="false"
    :segmented="{ footer: 'soft' }"
  >
    <NForm label-placement="top" @submit.prevent="submit">
      <NFormItem
        :label="i18n.t('form.titleLabel')"
        :validation-status="submitted && titleMissing ? 'error' : undefined"
        :feedback="submitted && titleMissing ? i18n.t('form.titleRequired') : undefined"
      >
        <NInput
          v-model:value="title"
          autofocus
          :maxlength="SESSION_TITLE_MAX_LENGTH"
          show-count
          :placeholder="i18n.t('form.titlePlaceholder')"
          @keydown.enter.prevent="submit"
        />
      </NFormItem>

      <NFormItem :label="i18n.t('form.deckLabel')">
        <NRadioGroup
          v-model:value="preset"
          class="session-form__decks"
          :style="{ '--deck-border': theme.borderColor, '--deck-on': theme.primaryColor }"
        >
          <NFlex vertical :size="8">
            <NRadio
              v-for="option in presets"
              :key="option.value"
              :value="option.value"
              :class="['session-form__deck', { 'session-form__deck--on': preset === option.value }]"
            >
              <span class="session-form__deck-body">
                <NText strong>{{ deckName(option.value) }}</NText>
                <span class="session-form__cards" role="img" :aria-label="option.cards.join(' ')">
                  <PokerCard v-for="card in option.cards" :key="card" size="mini" :value="card" />
                </span>
              </span>
            </NRadio>
            <NRadio
              value="custom"
              :class="['session-form__deck', { 'session-form__deck--on': preset === 'custom' }]"
            >
              <span class="session-form__deck-body">
                <NText strong>{{ deckName("custom") }}</NText>
                <NText depth="3">{{ i18n.t("form.customHint") }}</NText>
              </span>
            </NRadio>
          </NFlex>
        </NRadioGroup>
      </NFormItem>

      <NFormItem
        v-if="preset === 'custom'"
        :label="i18n.t('form.cardsLabel')"
        :validation-status="cardStatus"
        :feedback="cardFeedback"
      >
        <NFlex vertical :size="8" class="session-form__custom">
          <NFlex v-if="customCards.length > 0" :size="6">
            <NTag v-for="card in customCards" :key="card" closable @close="removeCard(card)">
              {{ card }}
            </NTag>
          </NFlex>
          <NFlex :size="8" :wrap="false">
            <NInput
              v-model:value="draft"
              class="session-form__card-input"
              :placeholder="i18n.t('form.cardPlaceholder')"
              :status="cardError ? 'error' : undefined"
              :disabled="customCards.length >= CUSTOM_DECK_MAX_CARDS"
              :input-props="{ 'aria-label': i18n.t('form.cardPlaceholder') }"
              @update:value="cardError = null"
              @keydown.enter.prevent="addCard"
            />
            <NButton :disabled="customCards.length >= CUSTOM_DECK_MAX_CARDS" @click="addCard">
              {{ i18n.t("form.addCard") }}
            </NButton>
          </NFlex>
        </NFlex>
      </NFormItem>

      <NFormItem :label="i18n.t('form.extrasLabel')">
        <NFlex :size="16">
          <NCheckbox v-model:checked="question">{{ i18n.t("form.question") }}</NCheckbox>
          <NCheckbox v-model:checked="coffee">{{ i18n.t("form.coffee") }}</NCheckbox>
        </NFlex>
      </NFormItem>

      <NFormItem
        v-if="previewCards.length > 0"
        :label="i18n.t('form.previewLabel')"
        :show-feedback="false"
      >
        <NFlex :size="6">
          <PokerCard
            v-for="card in previewCards"
            :key="card"
            :value="card"
            :label="cardName(card)"
          />
        </NFlex>
      </NFormItem>
    </NForm>

    <template #footer>
      <NFlex justify="end" :size="8">
        <NButton @click="show = false">{{ i18n.t("form.cancel") }}</NButton>
        <NButton type="primary" @click="submit">{{ i18n.t("form.submit") }}</NButton>
      </NFlex>
    </template>
  </NModal>
</template>

<style scoped>
.session-form__decks {
  width: 100%;
}

/*
 * Each deck is a whole clickable tile: the radio itself is the tile. The theme colors come in as
 * inline variables because the modal renders its content outside this component's root.
 */
.session-form__decks :deep(.session-form__deck) {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--deck-border);
  border-radius: 8px;
}

.session-form__decks :deep(.session-form__deck--on) {
  border-color: var(--deck-on);
  background: color-mix(in srgb, var(--deck-on) 8%, transparent);
}

.session-form__deck-body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
}

.session-form__cards {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 3px;
}

.session-form__custom {
  width: 100%;
}

.session-form__card-input {
  width: 120px;
}
</style>
