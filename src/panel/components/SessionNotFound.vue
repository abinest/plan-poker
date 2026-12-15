<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { NButton, NEmpty, NFlex } from "naive-ui";

import { type en } from "../i18n";

/** What stands in for a session the room does not have: a link can name any id. No retry. */
const emit = defineEmits<{ back: [] }>();

const i18n = usePluginI18n<typeof en>();
</script>

<template>
  <NFlex class="session-not-found" justify="center" align="center">
    <NEmpty :description="i18n.t('session.notFound')">
      <template #extra>
        <NButton @click="emit('back')">{{ i18n.t("session.back") }}</NButton>
      </template>
    </NEmpty>
  </NFlex>
</template>

<style scoped>
.session-not-found {
  flex: 1;
  min-height: 200px;
  height: 100%;
}
</style>
