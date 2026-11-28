<script setup lang="ts">
import { IconChevronLeft, IconChevronRight } from '@jannchie/icons'
import { JIcon } from '@jannchie/icons-vue'
import { useMediaQuery } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

interface PaginationProps {
  page: number
  totalPages: number
  disabled?: boolean
}

interface PaginationEmits {
  (event: 'change', page: number): void
}

type PaginationItem = number | 'ellipsis-left' | 'ellipsis-right'

const props = defineProps<PaginationProps>()
const emit = defineEmits<PaginationEmits>()
const { t } = useI18n()

const isWide = useMediaQuery('(min-width: 640px)')
const total = computed(() => Math.max(1, props.totalPages))
const current = computed(() => Math.min(Math.max(props.page, 1), total.value))
const siblings = computed(() => (isWide.value ? 1 : 0))
const isDisabled = computed(() => props.disabled ?? false)
const jumpValue = ref('')

watch(current, () => {
  jumpValue.value = ''
})

const items = computed<PaginationItem[]>(() => {
  const totalPages = total.value
  const currentPage = current.value
  const siblingCount = siblings.value
  const maxVisible = siblingCount * 2 + 5

  if (totalPages <= maxVisible) {
    return range(1, totalPages)
  }

  const leftSibling = Math.max(currentPage - siblingCount, 2)
  const rightSibling = Math.min(currentPage + siblingCount, totalPages - 1)
  const showLeftDots = leftSibling > 2
  const showRightDots = rightSibling < totalPages - 1

  const list: PaginationItem[] = [1]
  if (showLeftDots) {
    list.push('ellipsis-left')
  }
  else {
    list.push(...range(2, leftSibling - 1))
  }
  list.push(...range(leftSibling, rightSibling))
  if (showRightDots) {
    list.push('ellipsis-right')
  }
  else {
    list.push(...range(rightSibling + 1, totalPages - 1))
  }
  list.push(totalPages)
  return list
})

const previousDisabled = computed(() => isDisabled.value || current.value <= 1)
const nextDisabled = computed(() => isDisabled.value || current.value >= total.value)
const showJump = computed(() => total.value > siblings.value * 2 + 5)

function range(start: number, end: number): number[] {
  const values: number[] = []
  for (let index = start; index <= end; index += 1) {
    values.push(index)
  }
  return values
}

function goTo(target: number): void {
  if (isDisabled.value || !Number.isFinite(target)) {
    return
  }

  const clamped = Math.min(Math.max(Math.round(target), 1), total.value)
  if (clamped === current.value) {
    return
  }

  emit('change', clamped)
}

function submitJump(): void {
  const value = Number(jumpValue.value)
  if (jumpValue.value.trim() && Number.isFinite(value)) {
    goTo(value)
  }
  jumpValue.value = ''
}
</script>

<template>
  <nav
    class="pagination"
    :aria-label="t('pagination.label')"
  >
    <div class="pagination__pages">
      <button
        type="button"
        class="pagination__btn pagination__step"
        :disabled="previousDisabled"
        :aria-label="t('pagination.prev')"
        :title="t('pagination.prev')"
        @click="goTo(current - 1)"
      >
        <JIcon :icon="IconChevronLeft" />
      </button>

      <template
        v-for="item in items"
        :key="item"
      >
        <span
          v-if="typeof item !== 'number'"
          class="pagination__ellipsis"
          aria-hidden="true"
        >…</span>
        <button
          v-else
          type="button"
          class="pagination__btn tabular"
          :class="{ 'is-current': item === current }"
          :aria-current="item === current ? 'page' : undefined"
          :aria-label="t('pagination.goTo', { page: item })"
          :disabled="isDisabled"
          @click="goTo(item)"
        >
          {{ item }}
        </button>
      </template>

      <button
        type="button"
        class="pagination__btn pagination__step"
        :disabled="nextDisabled"
        :aria-label="t('pagination.next')"
        :title="t('pagination.next')"
        @click="goTo(current + 1)"
      >
        <JIcon :icon="IconChevronRight" />
      </button>
    </div>

    <form
      v-if="showJump"
      class="pagination__jump"
      @submit.prevent="submitJump"
    >
      <label class="pagination__jump-label">
        <span>{{ t('pagination.jump') }}</span>
        <input
          v-model="jumpValue"
          class="tabular"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          :placeholder="String(current)"
          :disabled="isDisabled"
          :aria-label="t('pagination.jumpLabel', { total })"
        >
        <span class="tabular">/ {{ total }}</span>
      </label>
    </form>
  </nav>
</template>

<style scoped>
.pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.75rem 1.25rem;
}

.pagination__pages {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.pagination__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.25rem;
  height: 2.25rem;
  padding: 0 0.5rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-soft);
  font-size: 0.875rem;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    color 140ms ease;
}

.pagination__btn:hover:not(:disabled):not(.is-current) {
  background: var(--surface-muted);
  color: var(--ink);
}

.pagination__btn:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

.pagination__btn.is-current {
  background: var(--ink);
  color: var(--bg);
  font-weight: 600;
  cursor: default;
  opacity: 1;
}

.pagination__step {
  border-color: var(--border);
}

.pagination__ellipsis {
  min-width: 1.25rem;
  color: var(--faint);
  text-align: center;
}

.pagination__jump-label {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--muted);
  font-size: 0.8125rem;
}

.pagination__jump input {
  width: 4rem;
  height: 2.25rem;
  padding: 0 0.5rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  outline: none;
  background: var(--surface);
  color: var(--ink);
  text-align: center;
  font-size: 0.875rem;
}

.pagination__jump input:focus {
  border-color: var(--ink-soft);
}

.pagination__jump input::placeholder {
  color: var(--faint);
}
</style>
