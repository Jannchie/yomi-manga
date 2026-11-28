<script setup lang="ts">
import { JIcon } from '@jannchie/icons-vue'
import IconStar from '@jannchie/icons/fill/icons/star'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const MAX = 5
const stars = Array.from({ length: MAX }, (_, index) => index + 1)

const props = defineProps<{
  value: number | null
  disabled?: boolean
}>()
const emit = defineEmits<{ change: [value: number | null] }>()
const { t } = useI18n()

const rating = computed(() => {
  const rounded = Math.round(props.value ?? Number.NaN)
  return rounded >= 1 && rounded <= MAX ? rounded : null
})
/** Star under keyboard focus; previews that rating before it is chosen. */
const previewStar = ref<number | null>(null)
const shown = computed(() => previewStar.value ?? rating.value)
const groupLabel = computed(() =>
  rating.value === null ? t('rating.unrated') : t('rating.value', { value: rating.value }),
)

/** A mouse click also focuses the button, so only keyboard focus previews. */
function onStarFocus(event: FocusEvent, star: number): void {
  if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) {
    previewStar.value = star
  }
}

function select(star: number): void {
  emit('change', rating.value === star ? null : star)
}
</script>

<template>
  <div
    class="star-rating"
    :class="{ 'is-previewing': previewStar !== null }"
    role="group"
    :aria-label="groupLabel"
  >
    <button
      v-for="star in stars"
      :key="star"
      type="button"
      class="star-rating__star"
      :class="{ 'is-filled': shown !== null && star <= shown }"
      :disabled="disabled"
      :title="t('rating.set', { value: star })"
      :aria-label="t('rating.set', { value: star })"
      :aria-pressed="rating === star"
      @focus="onStarFocus($event, star)"
      @blur="previewStar = null"
      @click="select(star)"
    >
      <JIcon
        :icon="IconStar"
        :size="20"
        :radius="0"
        :variant="shown !== null && star <= shown ? 'fill' : 'outline'"
      />
    </button>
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
  width: 2rem;
  height: 2rem;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--faint);
  cursor: pointer;
  transition:
    transform 120ms var(--ease-out),
    color 120ms ease;
}

.star-rating__star.is-filled {
  color: var(--accent);
}

.star-rating__star:active:not(:disabled) {
  transform: scale(0.92);
}

.star-rating__star:disabled {
  cursor: default;
  opacity: 0.6;
}

.is-previewing .star-rating__star.is-filled {
  color: color-mix(in oklab, var(--accent) 80%, var(--ink));
}
</style>
