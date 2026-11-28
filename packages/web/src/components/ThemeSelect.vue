<script setup lang="ts">
import type { ThemeMode } from '../lib/theme'
import type { UiSelectOption } from './ui/UiSelect.vue'

import { IconMonitor, IconMoon, IconSun } from '@jannchie/icons'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { themeMode } from '../lib/theme'
import UiSelect from './ui/UiSelect.vue'

const { t } = useI18n()

const options = computed<UiSelectOption<ThemeMode>[]>(() => [
  { value: 'system', label: t('theme.system'), icon: IconMonitor },
  { value: 'light', label: t('theme.light'), icon: IconSun },
  { value: 'dark', label: t('theme.dark'), icon: IconMoon },
])
</script>

<template>
  <UiSelect
    v-model="themeMode"
    :options="options"
    :label="t('theme.label')"
    icon-only
  />
</template>
