<script setup lang="ts">
import { NAvatar } from "naive-ui";
import { computed } from "vue";

import { useMembers } from "../composables/use-members";

/**
 * A member's profile photo, or their initials when they have none or it cannot be loaded.
 * Decorative: the name next to it, or the group around it, says who it is.
 */
const props = defineProps<{ userId: string; size: number | "large" }>();

const members = useMembers();
const photo = computed(() => members.photo(props.userId));
const initials = computed(() => members.initials(props.userId));
</script>

<template>
  <NAvatar
    round
    :size="size"
    :src="photo ?? undefined"
    object-fit="cover"
    :img-props="{ alt: '' }"
    aria-hidden="true"
  >
    <!-- NAvatar draws its default slot instead of the photo, so there is none beside one. -->
    <template v-if="photo === null" #default>
      <span>{{ initials }}</span>
    </template>
    <template #fallback>
      <span>{{ initials }}</span>
    </template>
  </NAvatar>
</template>
