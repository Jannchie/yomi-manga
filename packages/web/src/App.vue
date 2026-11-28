<script setup lang="ts">
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute } from 'vue-router'

import LocaleSelect from './components/LocaleSelect.vue'
import ThemeSelect from './components/ThemeSelect.vue'
import { isLocale, localeStorageKey } from './i18n'

const { locale } = useI18n()
const route = useRoute()

watch(
  locale,
  (value) => {
    if (!isLocale(value)) {
      return
    }

    document.documentElement.lang = value

    try {
      localStorage.setItem(localeStorageKey, value)
    }
    catch {
      // Ignore storage failures (e.g. private mode restrictions).
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="app">
    <header
      v-if="!route.meta.immersive"
      class="site-header"
    >
      <div class="site-header__inner">
        <RouterLink
          class="brand"
          to="/"
          aria-label="Yomi"
        >
          <span
            class="brand__mark"
            lang="ja"
          >読み</span>
          <span class="brand__name">Yomi</span>
        </RouterLink>
        <div class="site-header__actions">
          <LocaleSelect />
          <ThemeSelect />
        </div>
      </div>
    </header>
    <RouterView />
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  min-height: 100dvh;
}

.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  border-bottom: 1px solid var(--border);
}

/* The blur lives on a pseudo-element: a backdrop-filter on the bar itself stops Chromium from painting popovers that overflow it. */
.site-header::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--scrim);
  backdrop-filter: saturate(1.4) blur(14px);
  -webkit-backdrop-filter: saturate(1.4) blur(14px);
}

.site-header__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 96rem;
  height: var(--header-h);
  margin: 0 auto;
  padding: 0 max(1rem, env(safe-area-inset-left)) 0 max(1rem, env(safe-area-inset-right));
}

.site-header__actions {
  display: flex;
  align-items: center;
  gap: 0.125rem;
}
</style>

<style>
.brand {
  display: inline-flex;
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
