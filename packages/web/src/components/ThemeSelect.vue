<script setup lang="ts">
import type { BasicColorSchema } from '@vueuse/core'

import type { UiSelectOption } from './ui/UiSelect.vue'

import { IconMonitor, IconMoon, IconSun } from '@jannchie/icons'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { useTheme } from '../lib/theme'
import UiSelect from './ui/UiSelect.vue'

const { t } = useI18n()
const { store } = useTheme()

const options = computed<UiSelectOption<BasicColorSchema>[]>(() => [
  { value: 'auto', label: t('theme.system'), icon: IconMonitor },
  { value: 'light', label: t('theme.light'), icon: IconSun },
  { value: 'dark', label: t('theme.dark'), icon: IconMoon },
])
</script>

<template>
  <UiSelect v-model="store" :options="options" :label="t('theme.label')" />
</template>
