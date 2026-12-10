<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { NButton, NEmpty, NFlex, NSpin } from "naive-ui";

import { type en } from "../i18n";

/** What stands in for the sessions until they arrive: a spinner, or the failure with a retry. */
defineProps<{ failed: boolean }>();
const emit = defineEmits<{ retry: [] }>();

const i18n = usePluginI18n<typeof en>();
</script>

<template>
  <NFlex class="load-state" justify="center" align="center">
    <NEmpty v-if="failed" :description="i18n.t('load.failed')">
      <template #extra>
        <NButton @click="emit('retry')">{{ i18n.t("load.retry") }}</NButton>
      </template>
    </NEmpty>
    <NSpin v-else :aria-label="i18n.t('load.loading')" role="status" />
  </NFlex>
</template>

<style scoped>
.load-state {
  flex: 1;
  min-height: 200px;
  height: 100%;
}
</style>
