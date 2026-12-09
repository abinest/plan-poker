<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { SpadeIcon } from "@lucide/vue";
import { NEmpty, NFlex, NIcon } from "naive-ui";

import { type en } from "./i18n";

defineProps<{ roomId: string; roomType: string; archived: boolean }>();

const i18n = usePluginI18n<typeof en>();
</script>

<template>
  <NFlex justify="center" align="center" style="height: 100%">
    <NEmpty :description="i18n.t('room.empty')">
      <template #icon>
        <NIcon><SpadeIcon /></NIcon>
      </template>
    </NEmpty>
  </NFlex>
</template>
