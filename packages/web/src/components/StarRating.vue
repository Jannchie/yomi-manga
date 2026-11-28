<script setup lang="ts">
import { JIcon } from '@jannchie/icons-vue'
import IconStar from '@jannchie/icons/fill/icons/star'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

interface StarRatingProps {
  value: number | null
  max?: number
  readonly?: boolean
  disabled?: boolean
  size?: 'sm' | 'md'
  ariaLabel?: string
}

interface StarRatingEmits {
  (event: 'change', value: number | null): void
  (event: 'update:value', value: number | null): void
}

const props = withDefaults(defineProps<StarRatingProps>(), {
  max: 5,
  readonly: false,
  disabled: false,
  size: 'md',
})
const emit = defineEmits<StarRatingEmits>()
const { t } = useI18n()

const hoverValue = ref<number | null>(null)
const safeMax = computed(() => Math.max(1, Math.round(props.max)))
const normalizedValue = computed(() => {
  if (typeof props.value !== 'number' || !Number.isFinite(props.value)) {
    return null
  }

  const rounded = Math.round(props.value)
  if (rounded < 1 || rounded > safeMax.value) {
    return null
  }

  return rounded
})
const isInteractive = computed(() => !props.readonly && !props.disabled)
const stars = computed(() => Array.from({ length: safeMax.value }, (_, index) => index + 1))
const iconSize = computed(() => (props.size === 'sm' ? 14 : 20))
const previewValue = computed(() => {
  if (!isInteractive.value || hoverValue.value === null) {
    return normalizedValue.value
  }

  return hoverValue.value
})
const groupLabel = computed(() => {
  if (props.ariaLabel) {
    return props.ariaLabel
  }

  if (normalizedValue.value === null) {
    return t('rating.unrated')
  }

  return t('rating.value', { value: normalizedValue.value })
})

function isFilled(star: number): boolean {
  return previewValue.value !== null && star <= previewValue.value
}

function setHover(star: number): void {
  if (!isInteractive.value) {
    return
  }

  hoverValue.value = star
}

function clearHover(): void {
  hoverValue.value = null
}

function select(star: number): void {
  if (!isInteractive.value) {
    return
  }

  const nextValue = normalizedValue.value === star ? null : star
  emit('update:value', nextValue)
  emit('change', nextValue)
}
</script>

<template>
  <div
    class="star-rating"
    :class="[
      `is-${size}`,
      {
        'is-interactive': isInteractive,
        'is-hovering': hoverValue !== null,
        'is-disabled': disabled,
      },
    ]"
    role="group"
    :aria-label="groupLabel"
    @mouseleave="clearHover"
  >
    <component
      :is="isInteractive ? 'button' : 'span'"
      v-for="star in stars"
      :key="star"
      :type="isInteractive ? 'button' : undefined"
      class="star-rating__star"
      :class="{ 'is-filled': isFilled(star) }"
      :title="isInteractive ? t('rating.set', { value: star }) : undefined"
      :aria-label="isInteractive ? t('rating.set', { value: star }) : undefined"
      :aria-pressed="isInteractive ? normalizedValue === star : undefined"
      @mouseenter="setHover(star)"
      @focus="setHover(star)"
      @blur="clearHover"
      @click="select(star)"
    >
      <JIcon
        :icon="IconStar"
        :size="iconSize"
        :radius="0"
        :variant="isFilled(star) ? 'fill' : 'outline'"
      />
    </component>
  </div>
</template>

<style scoped>
.star-rating {
  display: inline-flex;
  align-items: center;
}

.star-rating__star {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: none;
  color: var(--faint);
}

.star-rating__star.is-filled {
  color: var(--accent);
}

.is-md .star-rating__star {
  width: 2rem;
  height: 2rem;
  border-radius: var(--radius-sm);
}

.is-sm {
  gap: 1px;
}

.is-interactive .star-rating__star {
  cursor: pointer;
  transition:
    transform 120ms var(--ease-out),
    color 120ms ease;
}

.is-interactive .star-rating__star:hover {
  transform: scale(1.12);
}

.is-interactive .star-rating__star:active {
  transform: scale(0.92);
}

.is-hovering .star-rating__star.is-filled {
  color: color-mix(in oklab, var(--accent) 80%, var(--ink));
}

.is-disabled {
  opacity: 0.6;
}
</style>
