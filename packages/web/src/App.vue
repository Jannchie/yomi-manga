<script setup lang="ts">
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView, useRoute } from 'vue-router'

import AppHeader from './components/AppHeader.vue'
import LocaleSelect from './components/LocaleSelect.vue'
import ThemeSelect from './components/ThemeSelect.vue'
import { isLocale, localeStorageKey } from './i18n'
import { useTheme } from './lib/theme'

const { locale } = useI18n()
const route = useRoute()
// Apply the stored theme on every page, not only where a theme switcher is mounted.
useTheme()

watch(
  locale,
  value => {
    if (!isLocale(value)) {
      return
    }

    document.documentElement.lang = value

    try {
      localStorage.setItem(localeStorageKey, value)
    } catch {
      // Ignore storage failures (e.g. private mode restrictions).
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="app">
    <AppHeader v-if="!route.meta.immersive">
      <template #actions>
        <LocaleSelect />
        <ThemeSelect />
      </template>
    </AppHeader>
    <RouterView />
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  min-height: 100dvh;
}
</style>
