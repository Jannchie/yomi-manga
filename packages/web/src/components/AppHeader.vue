<script setup lang="ts">
import { IconChevronRight } from '@jannchie/icons'
import { JIcon } from '@jannchie/icons-vue'
import { RouterLink } from 'vue-router'

/**
 * The one header used by every page, so the brand, the action cluster and the bar
 * height never move when navigating. Pages fill the crumb and actions slots.
 */
const props = withDefaults(
  defineProps<{
    hidden?: boolean
    brandLabel?: string
    /** Replaces the brand link's navigation, e.g. to return to the list with its state intact. */
    onBrand?: () => void
  }>(),
  { hidden: false, brandLabel: 'Yomi', onBrand: undefined },
)

function handleBrandClick(event: MouseEvent): void {
  if (!props.onBrand || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
    return
  }
  event.preventDefault()
  props.onBrand()
}
</script>

<template>
  <header class="app-header" :class="{ 'is-hidden': hidden }">
    <div class="app-header__inner">
      <nav class="app-header__crumbs">
        <RouterLink class="brand" to="/" :aria-label="brandLabel" @click="handleBrandClick">
          <span class="brand__mark" lang="ja">読み</span>
          <span class="brand__name">Yomi</span>
        </RouterLink>
        <template v-if="$slots.crumb">
          <JIcon :icon="IconChevronRight" :size="14" class="app-header__sep" />
          <div class="app-header__crumb">
            <slot name="crumb" />
          </div>
        </template>
      </nav>
      <div class="app-header__actions">
        <slot name="actions" />
      </div>
    </div>
    <slot />
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 40;
  border-bottom: 1px solid var(--border);
  transition: transform 260ms var(--ease-out);
}

/* The blur lives on a pseudo-element: a backdrop-filter on the bar itself stops Chromium from painting popovers that overflow it. */
.app-header::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--scrim);
  backdrop-filter: saturate(1.4) blur(14px);
  -webkit-backdrop-filter: saturate(1.4) blur(14px);
}

.app-header.is-hidden {
  transform: translateY(calc(-100% - 1px));
}

.app-header__inner {
  display: flex;
  align-items: center;
  gap: 1rem;
  width: min(100% - 2 * var(--gutter), var(--content-max));
  height: var(--header-h);
  margin: 0 auto;
}

.app-header__crumbs {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
}

.app-header__sep {
  flex-shrink: 0;
  color: var(--faint);
}

.app-header__crumb {
  flex: 1;
  min-width: 0;
}

/* Glyphs, not the 36px hit areas, sit on the right content edge. */
.app-header__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.125rem;
  margin-right: calc(-1 * var(--icon-inset));
}

@media (max-width: 639px) {
  /* On phones the crumb needs the room; the mark alone identifies the app. */
  .app-header__crumbs:has(.app-header__crumb) .brand__name {
    display: none;
  }
}
</style>

<style>
.brand {
  display: inline-flex;
  flex-shrink: 0;
  align-items: baseline;
  gap: 0.5rem;
  color: var(--ink);
}

.brand .brand__mark {
  font-family: var(--font-brand);
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.02em;
}

.brand__mark::after {
  content: '';
  display: inline-block;
  width: 0.3rem;
  height: 0.3rem;
  margin-left: 0.15rem;
  border-radius: 50%;
  background: var(--accent);
}

.brand__name {
  color: var(--muted);
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: 0.04em;
}
</style>
