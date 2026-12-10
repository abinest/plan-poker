<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { NButton, NFlex, NText } from "naive-ui";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

import { type en } from "../i18n";

const props = defineProps<{ text: string }>();

const i18n = usePluginI18n<typeof en>();

const body = ref<HTMLElement | null>(null);
const expanded = ref(false);
const overflows = ref(false);

/** Whether the clamped text is cut off; checked only while it is clamped. */
function measure() {
  const element = body.value;
  if (!element || expanded.value) return;
  overflows.value = element.scrollHeight > element.clientHeight + 1;
}

let observer: ResizeObserver | null = null;

onMounted(() => {
  observer = new ResizeObserver(measure);
  if (body.value) observer.observe(body.value);
  measure();
});

onBeforeUnmount(() => observer?.disconnect());

watch(
  () => props.text,
  () => {
    expanded.value = false;
  },
);
watch([() => props.text, expanded], measure, { flush: "post" });
</script>

<template>
  <NFlex vertical :size="4" align="flex-start">
    <div ref="body" :class="['item-description', { 'item-description--clamped': !expanded }]">
      <NText depth="2">{{ text }}</NText>
    </div>
    <NButton
      v-if="overflows || expanded"
      text
      size="small"
      type="primary"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ i18n.t(expanded ? "voting.showLess" : "voting.showMore") }}
    </NButton>
  </NFlex>
</template>

<style scoped>
.item-description {
  max-width: 70ch;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.item-description--clamped {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
</style>
