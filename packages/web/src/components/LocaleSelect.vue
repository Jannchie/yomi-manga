<script setup lang="ts">
import type { Locale } from '../i18n'
import type { UiSelectOption } from './ui/UiSelect.vue'

import { IconLanguages } from '@jannchie/icons'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { isLocale } from '../i18n'
import UiSelect from './ui/UiSelect.vue'

const { locale, t } = useI18n()

// Each language is named in its own script so it stays recognisable whatever the UI language is.
const options = computed<UiSelectOption<Locale>[]>(() => [
  { value: 'zh', label: '简体中文', lang: 'zh-Hans' },
  { value: 'ja', label: '日本語', lang: 'ja' },
  { value: 'en', label: 'English', lang: 'en' },
])

const value = computed<Locale>({
  get: () => (isLocale(locale.value) ? locale.value : 'en'),
  set: (next) => {
    locale.value = next
  },
})
</script>

<template>
  <UiSelect
    v-model="value"
    :options="options"
    :label="t('locale.label')"
    :icon="IconLanguages"
    icon-only
  />
</template>
