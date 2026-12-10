import { usePluginI18n } from "@abinest/plugin-sdk-panel";

import { type Card, type DeckPreset, COFFEE_CARD, QUESTION_CARD } from "../../shared/poker-model";
import { type en } from "../i18n";

/** Translated names of decks and the accessible names of cards. */
export function useDeckLabels() {
  const i18n = usePluginI18n<typeof en>();

  function deckName(preset: DeckPreset): string {
    return i18n.t(`deck.${preset}`);
  }

  /** What a screen reader says for a card: the special cards get words, others read as written. */
  function cardName(card: Card): string {
    if (card === COFFEE_CARD) return i18n.t("deck.coffee");
    if (card === QUESTION_CARD) return i18n.t("deck.question");
    return card;
  }

  return { deckName, cardName };
}
