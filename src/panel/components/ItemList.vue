<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import { EllipsisIcon, PlayIcon, PlusIcon, RotateCcwIcon } from "@lucide/vue";
import {
  NButton,
  NDropdown,
  type DropdownOption,
  NFlex,
  NIcon,
  NInput,
  NList,
  NListItem,
  NTag,
  NText,
  NTooltip,
  useThemeVars,
} from "naive-ui";
import { computed, nextTick, ref } from "vue";

import {
  type Item,
  type ItemStatus,
  type SessionView,
  ITEM_DESCRIPTION_MAX_LENGTH,
  ITEM_TITLE_MAX_LENGTH,
  sessionTotals,
} from "../../shared/poker-model";
import { type FocusTarget, focusElement } from "../composables/focus";
import { type en } from "../i18n";
import { injectRoomStore, newId } from "../store/room-store";

const props = defineProps<{ data: SessionView; readonly: boolean }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const theme = useThemeVars();

const session = computed(() => props.data.session);
const items = computed(() => session.value.items);
const canManage = computed(() => props.data.viewer.isModerator && !props.readonly);
const totals = computed(() => sessionTotals({ ...session.value, votes: {} }));

type TagType = "default" | "info" | "warning" | "success";
const STATUS_TAG: Record<ItemStatus, TagType> = {
  pending: "default",
  voting: "info",
  revealed: "warning",
  estimated: "success",
  skipped: "default",
};

function isActive(item: Item): boolean {
  return item.id === session.value.activeItemId;
}

// #region Adding

const newTitle = ref("");
const newDescription = ref("");
const showDescription = ref(false);
const addError = ref(false);
const addInput = ref<FocusTarget>(null);
const addDescriptionInput = ref<FocusTarget>(null);

function add() {
  if (newTitle.value.trim().length === 0) {
    addError.value = true;
    return;
  }
  const added = store.dispatch({
    type: "addItem",
    sessionId: session.value.id,
    id: newId(),
    title: newTitle.value,
    description: newDescription.value,
  });
  if (!added) return;
  newTitle.value = "";
  newDescription.value = "";
  showDescription.value = false;
  addError.value = false;
  void nextTick(() => focusElement(addInput.value));
}

function onTitleEnter(event: KeyboardEvent) {
  if (event.isComposing) return;
  event.preventDefault();
  add();
}

function clearTitle() {
  newTitle.value = "";
  addError.value = false;
}

function openDescription() {
  showDescription.value = true;
  void nextTick(() => focusElement(addDescriptionInput.value));
}

// #endregion

// #region Row actions

const editingId = ref<string | null>(null);
const editTitle = ref("");
const editDescription = ref("");
const editError = ref(false);
const editInput = ref<FocusTarget>(null);
const confirmingId = ref<string | null>(null);
/** Whether the open delete confirmation already took focus. */
let focusedCancel = false;
const root = ref<HTMLElement | null>(null);

function setEditInput(target: FocusTarget) {
  editInput.value = target;
}

function focusRow(itemId: string) {
  void nextTick(() =>
    focusElement(root.value?.querySelector(`[data-item-actions="${CSS.escape(itemId)}"]`)),
  );
}

/** An estimated or skipped item is voted again; its button and label say so. */
function isRevote(item: Item): boolean {
  return item.status === "estimated" || item.status === "skipped";
}

function startVote(item: Item) {
  confirmingId.value = null;
  editingId.value = null;
  const started = store.dispatch({
    type: "startVote",
    sessionId: session.value.id,
    itemId: item.id,
  });
  // The button leaves the active row, so focus moves to the row's menu.
  if (started) focusRow(item.id);
}

function options(item: Item): DropdownOption[] {
  return [
    { key: "edit", label: i18n.t("items.edit") },
    { key: "delete", label: i18n.t("items.delete"), disabled: isActive(item) },
  ];
}

function onSelect(key: string, item: Item) {
  focusedCancel = false;
  if (key === "edit") {
    confirmingId.value = null;
    editingId.value = item.id;
    editTitle.value = item.title;
    editDescription.value = item.description ?? "";
    editError.value = false;
    void nextTick(() => focusElement(editInput.value));
  } else {
    editingId.value = null;
    confirmingId.value = item.id;
  }
}

function saveEdit(item: Item) {
  if (editTitle.value.trim().length === 0) {
    editError.value = true;
    return;
  }
  const saved = store.dispatch({
    type: "editItem",
    sessionId: session.value.id,
    itemId: item.id,
    title: editTitle.value,
    description: editDescription.value,
  });
  if (!saved) return;
  editingId.value = null;
  focusRow(item.id);
}

function onEditEnter(event: KeyboardEvent, item: Item) {
  if (event.isComposing) return;
  event.preventDefault();
  saveEdit(item);
}

function cancelEdit(item: Item) {
  editingId.value = null;
  focusRow(item.id);
}

function focusDeleteCancel(target: FocusTarget) {
  if (!target || focusedCancel) return;
  focusedCancel = true;
  void nextTick(() => focusElement(target));
}

function cancelDelete(item: Item) {
  confirmingId.value = null;
  focusedCancel = false;
  focusRow(item.id);
}

function deleteItem(item: Item) {
  confirmingId.value = null;
  focusedCancel = false;
  const deleted = store.dispatch({
    type: "deleteItem",
    sessionId: session.value.id,
    itemId: item.id,
  });
  if (deleted) void nextTick(() => focusElement(addInput.value));
}

// #endregion
</script>

<template>
  <section ref="root" aria-labelledby="item-list-title">
    <NList bordered>
      <template #header>
        <NText id="item-list-title" strong>{{ i18n.t("items.title") }}</NText>
      </template>

      <NListItem v-if="items.length === 0">
        <NText depth="3">{{ i18n.t("items.empty") }}</NText>
      </NListItem>

      <NListItem
        v-for="item in items"
        :key="item.id"
        :style="isActive(item) ? { backgroundColor: theme.actionColor } : undefined"
        :aria-current="isActive(item) ? 'true' : undefined"
      >
        <NFlex v-if="editingId === item.id" vertical :size="8">
          <NInput
            :ref="setEditInput"
            v-model:value="editTitle"
            :maxlength="ITEM_TITLE_MAX_LENGTH"
            :status="editError ? 'error' : undefined"
            :input-props="{ 'aria-label': i18n.t('items.titleLabel') }"
            @update:value="editError = false"
            @keydown.enter="onEditEnter($event, item)"
            @keydown.esc="cancelEdit(item)"
          />
          <NText v-if="editError" type="error">{{ i18n.t("items.titleRequired") }}</NText>
          <NInput
            v-model:value="editDescription"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 6 }"
            :maxlength="ITEM_DESCRIPTION_MAX_LENGTH"
            :placeholder="i18n.t('items.descriptionLabel')"
            :input-props="{ 'aria-label': i18n.t('items.descriptionLabel') }"
            @keydown.ctrl.enter.prevent="saveEdit(item)"
            @keydown.meta.enter.prevent="saveEdit(item)"
            @keydown.esc="cancelEdit(item)"
          />
          <NFlex justify="end" :size="8">
            <NButton size="small" @click="cancelEdit(item)">{{ i18n.t("items.cancel") }}</NButton>
            <NButton size="small" type="primary" @click="saveEdit(item)">
              {{ i18n.t("items.save") }}
            </NButton>
          </NFlex>
        </NFlex>

        <NFlex
          v-else-if="confirmingId === item.id"
          vertical
          :size="8"
          @keydown.esc.stop="cancelDelete(item)"
        >
          <NText>{{ i18n.t("items.deleteConfirm", { title: item.title }) }}</NText>
          <NFlex justify="end" :size="8">
            <NButton :ref="focusDeleteCancel" size="small" @click="cancelDelete(item)">
              {{ i18n.t("items.cancel") }}
            </NButton>
            <NButton size="small" type="error" @click="deleteItem(item)">
              {{ i18n.t("items.delete") }}
            </NButton>
          </NFlex>
        </NFlex>

        <NFlex v-else justify="space-between" align="center" :wrap="false">
          <NText :strong="isActive(item)" class="item-list__title">{{ item.title }}</NText>
          <NFlex align="center" :size="4" :wrap="false">
            <NTag size="small" :bordered="false" :type="STATUS_TAG[item.status]">
              <template v-if="item.status === 'estimated'">
                <span class="item-list__sr">{{ i18n.t("items.estimate") }}</span>
                {{ item.estimate }}
              </template>
              <template v-else>{{ i18n.t(`items.status.${item.status}`) }}</template>
            </NTag>
            <NTooltip v-if="canManage && !isActive(item)">
              <template #trigger>
                <NButton
                  secondary
                  circle
                  size="small"
                  :aria-label="
                    i18n.t(isRevote(item) ? 'items.voteItemAgain' : 'items.voteItem', {
                      title: item.title,
                    })
                  "
                  @click="startVote(item)"
                >
                  <template #icon>
                    <NIcon>
                      <RotateCcwIcon v-if="isRevote(item)" />
                      <PlayIcon v-else />
                    </NIcon>
                  </template>
                </NButton>
              </template>
              {{ i18n.t(isRevote(item) ? "items.voteAgain" : "items.vote") }}
            </NTooltip>
            <NDropdown
              v-if="canManage"
              trigger="click"
              :options="options(item)"
              @select="(key: string) => onSelect(key, item)"
            >
              <NButton
                :data-item-actions="item.id"
                quaternary
                circle
                size="small"
                :aria-label="i18n.t('items.actions', { title: item.title })"
              >
                <template #icon>
                  <NIcon><EllipsisIcon /></NIcon>
                </template>
              </NButton>
            </NDropdown>
          </NFlex>
        </NFlex>
      </NListItem>

      <template #footer>
        <NFlex vertical :size="8">
          <template v-if="canManage">
            <NFlex :size="8" :wrap="false">
              <NInput
                ref="addInput"
                v-model:value="newTitle"
                :maxlength="ITEM_TITLE_MAX_LENGTH"
                :placeholder="i18n.t('items.placeholder')"
                :status="addError ? 'error' : undefined"
                :input-props="{ 'aria-label': i18n.t('items.titleLabel') }"
                @update:value="addError = false"
                @keydown.enter="onTitleEnter"
                @keydown.esc="clearTitle"
              />
              <NButton
                :disabled="newTitle.trim().length === 0"
                :aria-label="i18n.t('items.add')"
                @click="add"
              >
                <template #icon>
                  <NIcon><PlusIcon /></NIcon>
                </template>
              </NButton>
            </NFlex>
            <NText v-if="addError" type="error">{{ i18n.t("items.titleRequired") }}</NText>
            <NInput
              v-if="showDescription"
              ref="addDescriptionInput"
              v-model:value="newDescription"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 6 }"
              :maxlength="ITEM_DESCRIPTION_MAX_LENGTH"
              :placeholder="i18n.t('items.descriptionLabel')"
              :input-props="{ 'aria-label': i18n.t('items.descriptionLabel') }"
              @keydown.ctrl.enter.prevent="add"
              @keydown.meta.enter.prevent="add"
            />
            <NFlex v-else>
              <NButton text size="small" @click="openDescription">
                {{ i18n.t("items.addDescription") }}
              </NButton>
            </NFlex>
          </template>
          <NText v-if="totals.itemCount > 0" depth="3">
            {{
              i18n.t("sessions.estimatedOf", {
                estimated: totals.estimatedCount,
                total: totals.itemCount,
              })
            }}
          </NText>
        </NFlex>
      </template>
    </NList>
  </section>
</template>

<style scoped>
.item-list__title {
  min-width: 0;
  overflow-wrap: anywhere;
}

.item-list__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
