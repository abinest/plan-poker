<script setup lang="ts">
import { CoffeeIcon, SpadeIcon } from "@lucide/vue";
import { NIcon, useThemeVars } from "naive-ui";
import { computed } from "vue";

import { type Card, COFFEE_CARD } from "../../shared/poker-model";

/**
 * The one drawing of a poker card: face up with a value or an icon, face down once a vote is in,
 * or an empty slot. Decorative unless it has a label, which then names it for screen readers.
 */
const props = withDefaults(
  defineProps<{
    face?: "up" | "down" | "empty";
    value?: Card | null;
    tone?: "neutral" | "muted" | "primary" | "strong" | "info" | "warning" | "success";
    size?: "mini" | "small" | "large";
    label?: string;
    /** A line along the bottom of a large card, such as how many picked it. */
    footer?: string;
  }>(),
  {
    face: "up",
    value: null,
    tone: "neutral",
    size: "small",
    label: undefined,
    footer: undefined,
  },
);

const theme = useThemeVars();

const colors = computed(() => {
  const tones = {
    neutral: theme.value.textColor3,
    muted: theme.value.textColor3,
    primary: theme.value.primaryColor,
    strong: theme.value.primaryColor,
    info: theme.value.infoColor,
    warning: theme.value.warningColor,
    success: theme.value.successColor,
  };
  return {
    "--tone": tones[props.tone],
    "--surface": theme.value.cardColor,
    "--ink": theme.value.textColor1,
    "--accent": theme.value.primaryColorPressed,
    "--muted": theme.value.textColor3,
    "--on-tone": theme.value.baseColor,
  };
});
</script>

<template>
  <span
    :class="[
      'poker-card',
      `poker-card--${face}`,
      `poker-card--${size}`,
      `poker-card--${tone}`,
      { 'poker-card--footed': footer },
    ]"
    :style="colors"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  >
    <NIcon v-if="face === 'down'"><SpadeIcon /></NIcon>
    <NIcon v-else-if="value === COFFEE_CARD"><CoffeeIcon /></NIcon>
    <template v-else-if="value !== null">{{ value }}</template>
    <slot v-else />
    <span v-if="footer" class="poker-card__footer">{{ footer }}</span>
  </span>
</template>

<style scoped>
.poker-card {
  display: inline-flex;
  flex: none;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  padding: 0 3px;
  border: 1px solid transparent;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.poker-card--mini {
  min-width: 16px;
  height: 22px;
  border-radius: 3px;
  font-size: 10px;
}

.poker-card--small {
  min-width: 30px;
  height: 40px;
  border-radius: 6px;
  font-size: 14px;
}

.poker-card--large {
  min-width: 52px;
  height: 72px;
  border-radius: 8px;
  font-size: 22px;
}

.poker-card--up {
  border-color: color-mix(in srgb, var(--tone) 65%, var(--surface));
  background: color-mix(in srgb, var(--tone) 12%, var(--surface));
  color: var(--ink);
}

.poker-card--down {
  border-color: var(--tone);
  background: var(--tone);
  color: var(--on-tone);
}

.poker-card--up.poker-card--strong {
  border-width: 2px;
  border-color: var(--tone);
  background: color-mix(in srgb, var(--tone) 18%, var(--surface));
  color: var(--accent);
}

/* Faded, but still dark enough to read. */
.poker-card--up.poker-card--muted {
  border-color: color-mix(in srgb, var(--muted) 35%, var(--surface));
  background: var(--surface);
  color: color-mix(in srgb, var(--muted) 75%, var(--ink));
}

.poker-card--footed {
  position: relative;
  padding-bottom: 16px;
}

.poker-card__footer {
  position: absolute;
  right: 0;
  bottom: 6px;
  left: 0;
  font-size: 11px;
  white-space: nowrap;
  text-align: center;
}

.poker-card--empty {
  border-style: dashed;
  border-color: color-mix(in srgb, var(--muted) 70%, var(--surface));
  color: var(--muted);
}
</style>
