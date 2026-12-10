<script setup lang="ts">
import { usePluginI18n } from "@abinest/plugin-sdk-panel";
import {
  ChartColumnIcon,
  EllipsisIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
  SkipForwardIcon,
} from "@lucide/vue";
import {
  NButton,
  NCard,
  NDropdown,
  type DropdownOption,
  NFlex,
  NIcon,
  NInput,
  NList,
  NListItem,
  NProgress,
  NText,
  NTooltip,
  useThemeVars,
} from "naive-ui";
import { computed, nextTick, ref } from "vue";

import {
  type Item,
  type SessionView,
  ITEM_DESCRIPTION_MAX_LENGTH,
  ITEM_TITLE_MAX_LENGTH,
  sessionTotals,
} from "../../shared/poker-model";
import { type FocusTarget, focusElement } from "../composables/focus";
import { useDeckLabels } from "../composables/use-deck-labels";
import { type en } from "../i18n";
import { injectRoomStore } from "../store/room-store";

import PokerCard from "./PokerCard.vue";

const props = defineProps<{ data: SessionView; readonly: boolean }>();
const emit = defineEmits<{ voteStarted: [] }>();

const i18n = usePluginI18n<typeof en>();
const store = injectRoomStore();
const theme = useThemeVars();
const { cardName } = useDeckLabels();

const session = computed(() => props.data.session);
const items = computed(() => session.value.items);
const canManage = computed(() => props.data.viewer.isModerator && !props.readonly);
const totals = computed(() => sessionTotals({ ...session.value, votes: {} }));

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

async function add() {
  if (newTitle.value.trim().length === 0) {
    addError.value = true;
    return;
  }
  const added = await store.dispatch("/item/add", {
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
  void add();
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

async function startVote(item: Item) {
  confirmingId.value = null;
  editingId.value = null;
  const started = await store.dispatch("/vote/start", { itemId: item.id }, `start:${item.id}`);
  // The vote happens at the table above, so the screen takes the moderator there.
  if (started) emit("voteStarted");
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

async function saveEdit(item: Item) {
  if (editTitle.value.trim().length === 0) {
    editError.value = true;
    return;
  }
  const body = { itemId: item.id, title: editTitle.value, description: editDescription.value };
  const saved = await store.dispatch("/item/edit", body, `edit:${item.id}`);
  // The member may have moved on to another row while this one was being saved.
  if (!saved || editingId.value !== item.id) return;
  editingId.value = null;
  focusRow(item.id);
}

function onEditEnter(event: KeyboardEvent, item: Item) {
  if (event.isComposing) return;
  event.preventDefault();
  void saveEdit(item);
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

/** The confirmation stays, its button working, until the server answers. */
async function deleteItem(item: Item) {
  const deleted = await store.dispatch("/item/delete", { itemId: item.id }, `delete:${item.id}`);
  // A second click while the request is on its way changes nothing.
  if (store.isPending(`delete:${item.id}`) || confirmingId.value !== item.id) return;
  confirmingId.value = null;
  focusedCancel = false;
  if (deleted) void nextTick(() => focusElement(addInput.value));
  else focusRow(item.id);
}

// #endregion
</script>

<template>
  <section ref="root" aria-labelledby="item-list-title">
    <NCard size="small" :segmented="{ content: true, footer: true }">
      <template #header>
        <h3 id="item-list-title" class="item-list__heading">{{ i18n.t("items.title") }}</h3>
      </template>
      <template v-if="totals.itemCount > 0" #header-extra>
        <NText depth="3" class="item-list__small">
          {{
            i18n.t("sessions.estimatedOf", {
              estimated: totals.estimatedCount,
              total: totals.itemCount,
            })
          }}
        </NText>
      </template>

      <NProgress
        v-if="totals.itemCount > 0"
        type="line"
        class="item-list__progress"
        :percentage="Math.round((totals.estimatedCount / totals.itemCount) * 100)"
        :height="4"
        :show-indicator="false"
        status="success"
        aria-hidden="true"
      />

      <NText v-if="items.length === 0" depth="3" class="item-list__none">
        {{ i18n.t("items.empty") }}
      </NText>

      <NList v-else class="item-list__rows" :show-divider="false">
        <NListItem
          v-for="item in items"
          :key="item.id"
          :class="['item-list__row', { 'item-list__row--active': isActive(item) }]"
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
              <NButton
                size="small"
                type="primary"
                :loading="store.isPending(`edit:${item.id}`)"
                @click="saveEdit(item)"
              >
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
              <NButton
                size="small"
                type="error"
                :loading="store.isPending(`delete:${item.id}`)"
                @click="deleteItem(item)"
              >
                {{ i18n.t("items.delete") }}
              </NButton>
            </NFlex>
          </NFlex>

          <div v-else class="item-list__line">
            <PokerCard
              v-if="item.status === 'estimated'"
              tone="success"
              :value="item.estimate"
              :label="`${i18n.t('items.estimate')} ${cardName(item.estimate ?? '')}`"
            />
            <PokerCard v-else-if="item.status === 'voting'" face="down" tone="info" />
            <PokerCard v-else-if="item.status === 'revealed'" tone="warning">
              <NIcon><ChartColumnIcon /></NIcon>
            </PokerCard>
            <PokerCard v-else face="empty">
              <NIcon v-if="item.status === 'skipped'"><SkipForwardIcon /></NIcon>
            </PokerCard>

            <div class="item-list__text">
              <NText :strong="isActive(item)" class="item-list__title">{{ item.title }}</NText>
              <NText depth="3" class="item-list__small">
                {{ i18n.t(`items.status.${item.status}`) }}
              </NText>
            </div>

            <NFlex v-if="canManage" align="center" :size="4" :wrap="false">
              <NTooltip v-if="!isActive(item)">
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
                    :loading="store.isPending(`start:${item.id}`)"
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
          </div>
        </NListItem>
      </NList>

      <template v-if="canManage" #footer>
        <NFlex vertical :size="8">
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
              :loading="store.isPending('/item/add')"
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
        </NFlex>
      </template>
    </NCard>
  </section>
</template>

<style scoped>
.item-list__heading {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.item-list__small {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.item-list__progress {
  margin-bottom: 8px;
}

.item-list__none {
  display: block;
  padding: 12px 0;
  text-align: center;
}

/* The rows are inset and rounded so the active one reads as a selected block. */
.item-list__rows :deep(.item-list__row) {
  margin: 0 -6px;
  padding: 8px 6px;
  border: 1px solid transparent;
  border-radius: 8px;
}

.item-list__rows :deep(.item-list__row--active) {
  border-color: color-mix(in srgb, v-bind("theme.infoColor") 45%, transparent);
  background: color-mix(in srgb, v-bind("theme.infoColor") 8%, transparent);
}

.item-list__line {
  display: flex;
  align-items: center;
  gap: 12px;
}

.item-list__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.item-list__title {
  overflow-wrap: anywhere;
}
</style>
