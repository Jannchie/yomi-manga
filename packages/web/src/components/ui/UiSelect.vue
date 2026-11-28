<script setup lang="ts" generic="T extends string | number">
import type { Icon } from '@jannchie/icons'

import { IconCheck, IconChevronDown } from '@jannchie/icons'
import { JIcon } from '@jannchie/icons-vue'
import { onClickOutside } from '@vueuse/core'
import { computed, nextTick, ref, useId, watch } from 'vue'

export interface UiSelectOption<V> {
  value: V
  label: string
  hint?: string
  icon?: Icon<string>
  lang?: string
}

const props = withDefaults(defineProps<{
  options: UiSelectOption<T>[]
  label: string
  icon?: Icon<string>
  /** Show only the icon in the trigger (label stays accessible). */
  iconOnly?: boolean
  align?: 'start' | 'end'
  placement?: 'bottom' | 'top'
}>(), {
  icon: undefined,
  iconOnly: false,
  align: 'end',
  placement: 'bottom',
})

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

watch(open, async (value) => {
  if (!value) {
    return
  }
  activeIndex.value = Math.max(0, props.options.findIndex(option => option.value === model.value))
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
  <div
    ref="root"
    class="ui-select"
  >
    <button
      ref="trigger"
      type="button"
      class="btn btn--ghost ui-select__trigger"
      :class="{ 'btn--icon': iconOnly, 'is-open': open }"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-label="iconOnly ? `${label}: ${selected?.label ?? ''}` : undefined"
      :title="iconOnly ? label : undefined"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <JIcon
        v-if="triggerIcon"
        :icon="triggerIcon"
        :size="18"
      />
      <template v-if="!iconOnly">
        <span class="sr-only">{{ label }}:</span>
        <span
          class="ui-select__value"
          :lang="selected?.lang"
        >{{ selected?.label }}</span>
        <JIcon
          :icon="IconChevronDown"
          :size="14"
          class="ui-select__chevron"
        />
      </template>
    </button>

    <Transition name="ui-pop">
      <ul
        v-if="open"
        :id="listboxId"
        ref="listbox"
        class="ui-select__menu"
        :class="[`is-${align}`, `is-${placement}`]"
        role="listbox"
        tabindex="-1"
        :aria-label="label"
        :aria-activedescendant="activeIndex >= 0 ? `${id}-opt-${activeIndex}` : undefined"
        @keydown="onListKeydown"
      >
        <li
          class="ui-select__heading"
          aria-hidden="true"
        >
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
          @mousemove="activeIndex = index"
        >
          <JIcon
            v-if="option.icon"
            :icon="option.icon"
            :size="16"
            class="ui-select__option-icon"
          />
          <span
            class="ui-select__option-label"
            :lang="option.lang"
          >{{ option.label }}</span>
          <span
            v-if="option.hint && option.hint !== option.label"
            class="ui-select__hint"
          >{{ option.hint }}</span>
          <JIcon
            :icon="IconCheck"
            :size="16"
            class="ui-select__check"
          />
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
  gap: 0.35rem;
  padding: 0 0.6rem;
  color: var(--ink-soft);
}

.ui-select__trigger.btn--icon {
  padding: 0;
}

.ui-select__trigger.is-open {
  background: var(--surface-muted);
  color: var(--ink);
}

.ui-select__value {
  font-weight: 500;
}

.ui-select__chevron {
  color: var(--faint);
  transition: transform 160ms var(--ease-out);
}

.is-open .ui-select__chevron {
  transform: rotate(180deg);
}

.ui-select__menu {
  position: absolute;
  z-index: 60;
  min-width: 11rem;
  max-height: min(22rem, 70vh);
  overflow-y: auto;
  margin: 0;
  padding: 0.3rem;
  list-style: none;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-md);
  outline: none;
}

.ui-select__menu.is-bottom {
  top: calc(100% + 0.4rem);
  transform-origin: top;
}

.ui-select__menu.is-top {
  bottom: calc(100% + 0.4rem);
  transform-origin: bottom;
}

.ui-select__menu.is-end {
  right: 0;
}

.ui-select__menu.is-start {
  left: 0;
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

.ui-select__hint {
  color: var(--faint);
  font-size: 0.75rem;
}

.ui-select__check {
  color: var(--accent);
  visibility: hidden;
}

.ui-select__option[aria-selected='true'] .ui-select__check {
  visibility: visible;
}

.ui-pop-enter-active,
.ui-pop-leave-active {
  transition:
    opacity 140ms ease,
    transform 160ms var(--ease-out);
}

.ui-pop-enter-from,
.ui-pop-leave-to {
  opacity: 0;
  transform: scale(0.97) translateY(-4px);
}

.is-top.ui-pop-enter-from,
.is-top.ui-pop-leave-to {
  transform: scale(0.97) translateY(4px);
}
</style>
