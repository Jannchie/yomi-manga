<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { coverPlaceholderUrl, isCoverHashReady, whenCoverHashReady } from '../lib/cover-hash'

const props = defineProps<{ hash: string | null | undefined }>()

const ready = ref(isCoverHashReady())
const src = computed(() => (ready.value && props.hash ? coverPlaceholderUrl(props.hash) : null))

onMounted(() => {
  if (!ready.value) {
    void whenCoverHashReady().then(() => {
      ready.value = isCoverHashReady()
    })
  }
})
</script>

<template>
  <img v-if="src" :src="src" alt="" aria-hidden="true" class="cover-placeholder" decoding="sync" />
</template>
