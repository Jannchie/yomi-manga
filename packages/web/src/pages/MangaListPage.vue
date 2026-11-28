<script setup lang="ts">
import type { MangaListItem } from '../lib/api'

import { IconAlertCircle, IconBooks, IconImageOff, IconSearch, IconX } from '@jannchie/icons'
import { JIcon } from '@jannchie/icons-vue'
import IconStar from '@jannchie/icons/fill/icons/star'
import { onKeyStroke, useDebounceFn } from '@vueuse/core'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import PaginationBar from '../components/PaginationBar.vue'
import { useMangaListQuery } from '../composables/useMangaListQuery'
import { coverImageSrcSet, coverImageUrl, fetchMangaPage, fetchMangaTypes } from '../lib/api'
import { resolveCategoryLabel } from '../lib/categories'
import { detectTextLang } from '../lib/text'

type ErrorState = { message: string } | { key: 'loadManga' }

const { t, te, locale } = useI18n()
const { page, searchInput, searchQuery, selectedType, setPage, setSearch, setType } =
  useMangaListQuery()
const pageSize = 12
const placeholderItems = Array.from({ length: pageSize }, (_, index) => index)
const items = ref<MangaListItem[]>([])
const total = ref(0)
const loading = ref(false)
const hasLoaded = ref(false)
const error = ref<ErrorState | null>(null)
const types = ref<string[]>([])
const loadedCovers = ref<Record<number, boolean>>({})
const searchField = ref<HTMLInputElement | null>(null)

function updateDocumentTitle(): void {
  document.title = t('meta.listTitle')
}

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const errorMessage = computed(() => {
  if (!error.value) {
    return null
  }
  if ('message' in error.value) {
    return error.value.message
  }
  return t('errors.loadManga')
})
const heading = computed(() => {
  if (searchQuery.value) {
    return t('list.searchHeading', { query: searchQuery.value })
  }
  if (selectedType.value) {
    return resolveCategoryLabel(selectedType.value, t, te)
  }
  return t('list.heading')
})
const categoryOptions = computed(() => [
  { value: null, label: t('common.all') },
  ...types.value.map(type => ({ value: type, label: resolveCategoryLabel(type, t, te) })),
])

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    const response = await fetchMangaPage(
      page.value,
      pageSize,
      selectedType.value,
      searchQuery.value,
    )
    items.value = response.data
    total.value = response.total

    if (page.value > response.totalPages) {
      setPage(Math.max(1, response.totalPages))
    }
  } catch (error_) {
    error.value = error_ instanceof Error ? { message: error_.message } : { key: 'loadManga' }
  } finally {
    loading.value = false
    hasLoaded.value = true
  }
}

async function loadTypes(): Promise<void> {
  try {
    types.value = await fetchMangaTypes()
  } catch {
    types.value = []
  }
}

onMounted(() => {
  void loadTypes()
})

watch(locale, updateDocumentTitle, { immediate: true })

const commitSearch = useDebounceFn(() => {
  const nextSearch = normalizeSearch(searchInput.value)
  if (nextSearch === searchQuery.value && page.value === 1) {
    return
  }

  setSearch(nextSearch)
}, 300)

watch(
  [page, selectedType, searchQuery],
  () => {
    void load()
  },
  { immediate: true },
)

watch(page, (value, previous) => {
  if (value !== previous) {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }
})

watch(searchInput, () => {
  if (searchInput.value === (searchQuery.value ?? '')) {
    return
  }

  commitSearch()
})

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

// "/" focuses search; ← / → flip pages when nothing else wants the keys.
onKeyStroke(['/', 'ArrowLeft', 'ArrowRight'], event => {
  if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) {
    return
  }
  if (event.key === '/') {
    event.preventDefault()
    searchField.value?.focus()
    return
  }
  if (loading.value) {
    return
  }
  if (event.key === 'ArrowLeft' && page.value > 1) {
    setPage(page.value - 1)
  }
  if (event.key === 'ArrowRight' && page.value < totalPages.value) {
    setPage(page.value + 1)
  }
})

function clearSearch(): void {
  searchInput.value = ''
  setSearch(null)
  searchField.value?.focus()
}

function markCoverLoaded(id: number): void {
  loadedCovers.value = { ...loadedCovers.value, [id]: true }
}

function cardCategory(item: MangaListItem): string | null {
  const type = item.type?.trim()
  return type ? resolveCategoryLabel(type, t, te) : null
}

function cardTags(item: MangaListItem): string | null {
  const tags = (item.tags ?? []).map(tag => tag.trim()).filter(Boolean)
  return tags.length > 0 ? tags.join(' · ') : null
}

function normalizeSearch(value: string): string | null {
  const trimmed = value.trim()
  return trimmed || null
}
</script>

<template>
  <main class="library">
    <section class="library__head">
      <div class="library__title-row">
        <div class="library__title">
          <h1 :lang="detectTextLang(heading)">
            {{ heading }}
          </h1>
          <p class="library__count tabular" :class="{ 'is-pending': loading && !hasLoaded }">
            {{ t('list.count', { count: total.toLocaleString(locale) }, total) }}
          </p>
        </div>
        <label class="field library__search">
          <JIcon :icon="IconSearch" :size="16" class="library__search-icon" />
          <input
            ref="searchField"
            v-model="searchInput"
            type="search"
            enterkeyhint="search"
            :placeholder="t('list.searchPlaceholder')"
            :aria-label="t('list.searchLabel')"
            @keydown.esc="clearSearch"
          />
          <button
            v-if="searchInput"
            type="button"
            class="library__search-clear"
            :aria-label="t('list.clearSearch')"
            @click="clearSearch"
          >
            <JIcon :icon="IconX" :size="14" />
          </button>
          <kbd v-else class="library__search-kbd" aria-hidden="true">/</kbd>
        </label>
      </div>

      <div class="category-rail" role="toolbar" :aria-label="t('common.category')">
        <button
          v-for="option in categoryOptions"
          :key="option.value ?? '__all'"
          type="button"
          class="chip"
          :aria-pressed="selectedType === option.value"
          @click="setType(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </section>

    <div v-if="errorMessage" class="notice notice--error" role="alert">
      <JIcon :icon="IconAlertCircle" />
      <span>{{ errorMessage }}</span>
      <button type="button" class="btn" @click="load">
        {{ t('common.retry') }}
      </button>
    </div>

    <div v-else-if="loading && items.length === 0" class="manga-grid" aria-hidden="true">
      <div v-for="index in placeholderItems" :key="index" class="manga-card">
        <div class="manga-card__cover skeleton" />
        <div class="manga-card__meta skeleton-lines">
          <span class="skeleton skeleton-line" />
          <span class="skeleton skeleton-line w-2/3" />
        </div>
      </div>
    </div>

    <div v-else-if="items.length === 0" class="notice notice--empty">
      <JIcon :icon="IconBooks" :size="28" />
      <p>{{ searchQuery ? t('list.noResults') : t('list.empty') }}</p>
      <button
        v-if="searchQuery || selectedType"
        type="button"
        class="btn"
        @click="
          searchInput = '';
          setType(null);
          setSearch(null)
        "
      >
        {{ t('list.resetFilters') }}
      </button>
    </div>

    <div v-else class="manga-grid" :class="{ 'is-refreshing': loading }" :aria-busy="loading">
      <RouterLink v-for="item in items" :key="item.id" :to="`/manga/${item.id}`" class="manga-card">
        <div class="manga-card__cover">
          <div
            v-if="item.coverPath && !loadedCovers[item.id]"
            class="manga-placeholder absolute inset-0"
          />
          <img
            v-if="item.coverPath"
            :src="coverImageUrl(item.coverPath)"
            :srcset="coverImageSrcSet(item.coverPath)"
            :alt="t('list.coverAlt', { title: item.title })"
            class="manga-image manga-image-cover"
            :class="{ 'is-loaded': loadedCovers[item.id] }"
            loading="lazy"
            decoding="async"
            @load="markCoverLoaded(item.id)"
            @error="markCoverLoaded(item.id)"
          />
          <div v-else class="manga-card__no-cover">
            <JIcon :icon="IconImageOff" />
            <span>{{ t('list.noCover') }}</span>
          </div>
          <span
            v-if="typeof item.rating === 'number' && item.rating > 0"
            class="manga-card__rating tabular"
            :aria-label="t('rating.value', { value: item.rating })"
          >
            <JIcon :icon="IconStar" variant="fill" :radius="0" :size="12" />
            {{ item.rating }}
          </span>
        </div>
        <div class="manga-card__meta">
          <p class="manga-card__title" :lang="detectTextLang(item.title)" :title="item.title">
            {{ item.title }}
          </p>
          <p v-if="cardCategory(item) || cardTags(item)" class="manga-card__sub">
            <span v-if="cardCategory(item)" class="manga-card__type">{{ cardCategory(item) }}</span>
            <span v-if="cardTags(item)" class="manga-card__tags">{{ cardTags(item) }}</span>
          </p>
        </div>
      </RouterLink>
    </div>

    <PaginationBar
      v-if="items.length > 0 && totalPages > 1"
      class="library__pagination"
      :page="page"
      :total-pages="totalPages"
      :disabled="loading"
      @change="setPage($event)"
    />
  </main>
</template>

<style scoped>
.library {
  width: min(100% - 2 * var(--gutter), var(--content-max));
  margin: 0 auto;
  padding: 1.5rem 0 3rem;
}

@media (min-width: 640px) {
  .library {
    padding-top: 2rem;
  }
}

.library__head {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.library__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem 2rem;
}

.library__title {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  min-width: 0;
}

.library__title h1 {
  overflow: hidden;
  font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.015em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.library__count {
  flex-shrink: 0;
  color: var(--muted);
  font-size: 0.875rem;
}

.library__count.is-pending {
  visibility: hidden;
}

.library__search {
  flex: 1 1 18rem;
  max-width: 26rem;
  padding: 0 0.5rem 0 0.75rem;
  gap: 0.5rem;
}

.library__search-icon {
  flex-shrink: 0;
}

.library__search-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border: 0;
  border-radius: 50%;
  background: var(--surface-muted);
  color: var(--muted);
  cursor: pointer;
}

.library__search-clear:hover {
  color: var(--ink);
}

.library__search-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.375rem;
  height: 1.375rem;
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--faint);
  font-family: inherit;
  font-size: 0.75rem;
}

@media (hover: none) {
  .library__search-kbd {
    display: none;
  }
}

.category-rail {
  display: flex;
  gap: 0.5rem;
  margin: 0 calc(var(--gutter) * -1);
  padding: 0.125rem var(--gutter);
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  mask-image: linear-gradient(
    to right,
    transparent,
    #000 var(--gutter),
    #000 calc(100% - 2rem),
    transparent
  );
}

.category-rail::-webkit-scrollbar {
  display: none;
}

@media (min-width: 960px) {
  .category-rail {
    flex-wrap: wrap;
    overflow: visible;
    mask-image: none;
  }
}

/* ---------- Grid ---------- */
.manga-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem 0.875rem;
  transition: opacity 160ms ease;
}

.manga-grid.is-refreshing {
  opacity: 0.55;
  pointer-events: none;
}

@media (min-width: 640px) {
  .manga-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.75rem 1.25rem;
  }
}

@media (min-width: 960px) {
  .manga-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (min-width: 1360px) {
  .manga-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 2rem 1.5rem;
  }
}

.manga-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-radius: var(--radius-sm);
  outline-offset: 4px;
}

.manga-card__cover {
  position: relative;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--surface-muted);
  box-shadow: var(--cover-shadow);
  transition:
    transform 220ms var(--ease-out),
    box-shadow 220ms var(--ease-out);
}

.manga-card__cover::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: inherit;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.07);
  pointer-events: none;
}

.manga-card__cover img {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 240ms ease;
}

.manga-card__cover img.is-loaded {
  opacity: 1;
}

@media (hover: hover) {
  a.manga-card:hover .manga-card__cover {
    transform: translateY(-3px);
    box-shadow: var(--shadow-md);
  }

  a.manga-card:hover .manga-card__title {
    color: var(--accent);
  }
}

.manga-card__no-cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 100%;
  color: var(--faint);
  font-size: 0.75rem;
}

.manga-card__rating {
  position: absolute;
  left: 0.5rem;
  bottom: 0.5rem;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  height: 1.375rem;
  padding: 0 0.45rem;
  border-radius: 999px;
  background: rgb(18 18 16 / 0.72);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.manga-card__rating :deep(svg) {
  color: #ffb199;
}

.manga-card__meta {
  padding-top: 0.625rem;
}

.manga-card__meta.skeleton-lines {
  --skeleton-line-height: 0.8rem;
}

.manga-card__title {
  display: -webkit-box;
  overflow: hidden;
  color: var(--ink);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  /* Always reserve two lines so the meta line sits at the same height across a row. */
  min-height: calc(2 * 1.45em);
  transition: color 140ms ease;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}

.manga-card__sub {
  margin-top: 0.25rem;
  overflow: hidden;
  color: var(--muted);
  font-size: 0.75rem;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.manga-card__type {
  color: var(--ink-soft);
  font-weight: 500;
}

.manga-card__type + .manga-card__tags::before {
  content: ' · ';
}

/* ---------- States ---------- */
.notice {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--muted);
  font-size: 0.875rem;
}

.notice--error {
  border-color: color-mix(in oklab, var(--danger) 35%, var(--border));
  color: var(--danger);
}

.notice--error span {
  flex: 1;
}

.notice--empty {
  flex-direction: column;
  justify-content: center;
  min-height: 18rem;
  border-style: dashed;
  background: transparent;
  text-align: center;
}

.library__pagination {
  margin-top: 3rem;
}
</style>
