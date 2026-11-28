<script setup lang="ts" generic="T extends string | number">
import type { Icon } from '@jannchie/icons'

import { IconCheck } from '@jannchie/icons'
import { JIcon } from '@jannchie/icons-vue'
import { onClickOutside } from '@vueuse/core'
import { computed, nextTick, ref, useId, watch } from 'vue'

export interface UiSelectOption<V> {
  value: V
  label: string
  icon?: Icon<string>
  lang?: string
}

/** An icon button that opens a listbox. The label is announced and shown as the menu heading. */
const props = defineProps<{
  options: UiSelectOption<T>[]
  label: string
  /** Trigger icon when the selected option has none of its own. */
  icon?: Icon<string>
}>()

const model = defineModel<T>({ required: true })

const id = useId()
const listboxId = `${id}-listbox`
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const listbox = ref<HTMLElement | null>(null)
const open = ref(false)
const activeIndex = ref(-1)

const selected = computed(() => props.options.find(option => option.value === model.value) ?? null)
const triggerIcon = computed(() => selected.value?.icon ?? props.icon)

onClickOutside(root, () => close(false))

watch(open, async value => {
  if (!value) {
    return
  }
  activeIndex.value = Math.max(
    0,
    props.options.findIndex(option => option.value === model.value),
  )
  await nextTick()
  listbox.value?.focus()
})

function toggle(): void {
  open.value = !open.value
}

function close(restoreFocus = true): void {
  if (!open.value) {
    return
  }
  open.value = false
  if (restoreFocus) {
    trigger.value?.focus()
  }
}

function choose(index: number): void {
  const option = props.options[index]
  if (!option) {
    return
  }
  model.value = option.value
  close()
}

function move(delta: number): void {
  const count = props.options.length
  if (count === 0) {
    return
  }
  activeIndex.value = (activeIndex.value + delta + count) % count
}

function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    open.value = true
  }
}

function onListKeydown(event: KeyboardEvent): void {
  switch (event.key) {
    case 'ArrowDown': {
      event.preventDefault()
      move(1)
      break
    }
    case 'ArrowUp': {
      event.preventDefault()
      move(-1)
      break
    }
    case 'Home': {
      event.preventDefault()
      activeIndex.value = 0
      break
    }
    case 'End': {
      event.preventDefault()
      activeIndex.value = props.options.length - 1
      break
    }
    case 'Enter':
    case ' ': {
      event.preventDefault()
      choose(activeIndex.value)
      break
    }
    case 'Escape': {
      event.preventDefault()
      close()
      break
    }
    case 'Tab': {
      close(false)
      break
    }
  }
}
</script>

<template>
  <div ref="root" class="ui-select">
    <button
      ref="trigger"
      type="button"
      class="btn btn--ghost btn--icon ui-select__trigger"
      :class="{ 'is-open': open }"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-label="`${label}: ${selected?.label ?? ''}`"
      :title="label"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <JIcon v-if="triggerIcon" :icon="triggerIcon" />
    </button>

    <Transition name="ui-pop">
      <ul
        v-if="open"
        :id="listboxId"
        ref="listbox"
        class="popover ui-select__menu"
        role="listbox"
        tabindex="-1"
        :aria-label="label"
        :aria-activedescendant="activeIndex >= 0 ? `${id}-opt-${activeIndex}` : undefined"
        @keydown="onListKeydown"
      >
        <li class="ui-select__heading" aria-hidden="true">
          {{ label }}
        </li>
        <li
          v-for="(option, index) in options"
          :id="`${id}-opt-${index}`"
          :key="String(option.value)"
          role="option"
          class="ui-select__option"
          :class="{ 'is-active': index === activeIndex }"
          :aria-selected="option.value === model"
          @click="choose(index)"
        >
          <JIcon v-if="option.icon" :icon="option.icon" :size="16" class="ui-select__option-icon" />
          <span class="ui-select__option-label" :lang="option.lang">{{ option.label }}</span>
          <JIcon :icon="IconCheck" :size="16" class="ui-select__check" />
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.ui-select {
  position: relative;
  display: inline-flex;
}

.ui-select__trigger {
  color: var(--ink-soft);
}

.ui-select__trigger.is-open {
  background: var(--surface-muted);
  color: var(--ink);
}

.ui-select__menu {
  min-width: 11rem;
  max-height: min(22rem, 70vh);
  overflow-y: auto;
  margin: 0;
  padding: 0.3rem;
  list-style: none;
  outline: none;
}

.ui-select__heading {
  padding: 0.35rem 0.6rem 0.3rem;
  color: var(--faint);
  font-size: 0.75rem;
  font-weight: 500;
}

.ui-select__option {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 2.125rem;
  padding: 0 0.6rem;
  border-radius: var(--radius-sm);
  color: var(--ink-soft);
  font-size: 0.875rem;
  cursor: pointer;
  user-select: none;
}

.ui-select__option.is-active {
  background: var(--surface-muted);
  color: var(--ink);
}

.ui-select__option[aria-selected='true'] {
  color: var(--ink);
  font-weight: 500;
}

.ui-select__option-icon {
  color: var(--muted);
}

.ui-select__option-label {
  flex: 1;
}

.ui-select__check {
  color: var(--accent);
  visibility: hidden;
}

.ui-select__option[aria-selected='true'] .ui-select__check {
  visibility: visible;
}
</style>
