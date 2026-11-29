<script setup lang="ts">
import type { UiSelectOption } from '../components/ui/UiSelect.vue'
import type { MangaPage } from '../lib/api'

import {
  IconAlertCircle,
  IconArrowLeft,
  IconArrowUp,
  IconBookOpen,
  IconFullscreen,
  IconFullscreenExit,
  IconLayoutColumns,
} from '@jannchie/icons'
import { JIcon } from '@jannchie/icons-vue'
import {
  onClickOutside,
  onKeyStroke,
  useDebounceFn,
  useEventListener,
  useFullscreen,
  useLocalStorage,
} from '@vueuse/core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Waterfall } from 'vue-wf'

import AppHeader from '../components/AppHeader.vue'
import CoverPlaceholder from '../components/CoverPlaceholder.vue'
import StarRating from '../components/StarRating.vue'
import ThemeSelect from '../components/ThemeSelect.vue'
import UiSelect from '../components/ui/UiSelect.vue'
import {
  coverImageSrcSet,
  coverImageUrl,
  fetchMangaMeta,
  fetchMangaPages,
  readerPageUrl,
  updateMangaRating,
} from '../lib/api'
import { resolveCategoryLabel } from '../lib/categories'
import { formatDate, isoDate } from '../lib/date'
import { isPlainKey, markImageLoaded } from '../lib/dom'
import { detectTextLang } from '../lib/text'
import { usePagePreloader } from '../composables/usePagePreloader'

type ErrorState = { message: string } | { key: 'invalidMangaId' | 'loadManga' }
type ReaderWidth = 'narrow' | 'standard' | 'full'

const route = useRoute()
const router = useRouter()
const { t, te, locale } = useI18n()
const pages = ref<MangaPage[]>([])
const mangaTitle = ref<string | null>(null)
const mangaTags = ref<string[] | null>(null)
const mangaType = ref<string | null>(null)
const mangaRating = ref<number | null>(null)
const coverHash = ref<string | null>(null)
const ingestedAt = ref<number | null>(null)
const publishedAt = ref<number | null>(null)
const loading = ref(false)
const error = ref<ErrorState | null>(null)
const scrollElement = ref<Window | null>(null)
const currentOffset = ref<number | null>(null)
const ratingUpdating = ref(false)
const ratingError = ref<string | null>(null)

const readerWidth = useLocalStorage<ReaderWidth>('yomi-reader-width', 'standard')
const readerEl = ref<HTMLElement | null>(null)
const waterfall = ref<InstanceType<typeof Waterfall> | null>(null)
const progressEl = ref<HTMLElement | null>(null)
/** Document offset of the first page; changes only on load and resize. */
const readerTop = ref(0)
/** The pages have scrolled up under the bar: show the title there instead of the brand. */
const inReader = ref(false)
const currentPageIndex = ref(0)
const barHidden = ref(false)
const jumpOpen = ref(false)
const jumpRoot = ref<HTMLElement | null>(null)
const jumpValue = ref(1)
const { isFullscreen, isSupported: fullscreenSupported, toggle: toggleFullscreen } = useFullscreen()

const HASH_PREFIX = '#y='
let isActive = true
// Scroll state lives outside Vue: it changes every frame, and only the discrete values
// derived from it (inReader, currentPageIndex, barHidden) are reactive.
let scrollPos = 0
let lastScrollY = 0
let viewportHeight = 0
let headerHeight = 0
let scrollFrame = 0
/** Set while a scroll we started is running, so it doesn't count as the reader scrolling. */
let programmaticScroll = false
let programmaticTimer: ReturnType<typeof setTimeout> | undefined

const waterfallItems = computed(() =>
  pages.value.map(page => ({ width: getPageRatio(page), height: 1 })),
)
const pageUrls = computed(() => pages.value.map(page => readerPageUrl(page)))
// Network order is decided here, not by what the virtual list happens to render.
const { ready: readyPages } = usePagePreloader(pageUrls, currentPageIndex)
const mangaTypeLabel = computed(() => {
  const trimmed = mangaType.value?.trim()
  return trimmed ? resolveCategoryLabel(trimmed, t, te) : null
})
const mangaTagsList = computed(() => (mangaTags.value ?? []).map(tag => tag.trim()).filter(Boolean))
const titleLang = computed(() => detectTextLang(mangaTitle.value))
const coverPath = computed(() => pages.value[0]?.path ?? null)
const errorMessage = computed(() => {
  if (!error.value) {
    return null
  }
  if ('message' in error.value) {
    return error.value.message
  }
  if (error.value.key === 'invalidMangaId') {
    return t('errors.invalidMangaId')
  }
  return t('errors.loadManga')
})
const dateFacts = computed(() =>
  [
    { key: 'ingestedAt', label: t('viewer.ingestedAt'), value: ingestedAt.value },
    { key: 'publishedAt', label: t('viewer.publishedAt'), value: publishedAt.value },
  ].flatMap(fact =>
    typeof fact.value === 'number'
      ? [{ ...fact, text: formatDate(fact.value, locale.value), iso: isoDate(fact.value) }]
      : [],
  ),
)
const pageCountLabel = computed(() =>
  t('viewer.pageCount', { count: pages.value.length }, pages.value.length),
)
const ratingDisabled = computed(() => loading.value || ratingUpdating.value || error.value !== null)
const readerWidthOptions = computed<UiSelectOption<ReaderWidth>[]>(() => [
  { value: 'narrow', label: t('viewer.width.narrow') },
  { value: 'standard', label: t('viewer.width.standard') },
  { value: 'full', label: t('viewer.width.full') },
])

/** Page offsets relative to the reader container, from the waterfall layout. */
const pageOffsets = computed(() => waterfall.value?.layoutData.map(item => item.y) ?? [])
const readerHeight = computed(() => {
  let bottom = 0
  for (const item of waterfall.value?.layoutData ?? []) {
    bottom = Math.max(bottom, item.y + item.height)
  }
  return bottom
})
function updateDocumentTitle(): void {
  const resolvedTitle = mangaTitle.value?.trim()
  document.title = resolvedTitle
    ? t('meta.viewerTitle', { title: resolvedTitle })
    : t('meta.viewerTitleFallback')
}

async function load(): Promise<void> {
  const mangaId = Number(route.params.id)
  if (!Number.isInteger(mangaId) || mangaId <= 0) {
    error.value = { key: 'invalidMangaId' }
    pages.value = []
    mangaTitle.value = null
    mangaTags.value = null
    mangaType.value = null
    mangaRating.value = null
    coverHash.value = null
    ingestedAt.value = null
    publishedAt.value = null
    ratingError.value = null
    ratingUpdating.value = false
    loading.value = false
    return
  }

  loading.value = true
  error.value = null
  mangaTitle.value = null
  ratingError.value = null
  ratingUpdating.value = false

  try {
    const [meta, pageData] = await Promise.all([fetchMangaMeta(mangaId), fetchMangaPages(mangaId)])
    mangaTitle.value = meta.title

    // Merge stored tags with title-derived tags and deduplicate them.
    const existingTags = meta.tags || []
    const extractedTags = extractBracketTags(meta.title)
    mangaTags.value = [...new Set([...existingTags, ...extractedTags])]

    mangaType.value = meta.type
    mangaRating.value = typeof meta.rating === 'number' ? meta.rating : null
    coverHash.value = meta.coverHash ?? null
    ingestedAt.value = meta.ingestedAt ?? null
    publishedAt.value = meta.publishedAt ?? null
    currentPageIndex.value = 0
    pages.value = pageData
  } catch (error_) {
    error.value = error_ instanceof Error ? { message: error_.message } : { key: 'loadManga' }
    mangaTitle.value = null
    mangaTags.value = null
    mangaType.value = null
    mangaRating.value = null
    coverHash.value = null
    ingestedAt.value = null
    publishedAt.value = null
  } finally {
    loading.value = false
  }

  await nextTick()
  await nextFrame()
  measure()
  await scrollToHash(route.hash)
}

function readScrollY(): number {
  // iOS Safari compatibility: use documentElement.scrollTop as fallback.
  return Math.max(
    0,
    Math.round(
      window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0,
    ),
  )
}

/** Reads layout; call on load and resize only, never per scroll event. */
function measure(): void {
  viewportHeight = window.innerHeight
  headerHeight = document.querySelector('.app-header')?.getBoundingClientRect().height ?? 0
  scrollPos = readScrollY()
  if (readerEl.value) {
    readerTop.value = readerEl.value.getBoundingClientRect().top + scrollPos
  }
  syncScrollState()
}

/** Derives the reader state from scrollPos without reading layout. */
function syncScrollState(): void {
  inReader.value = pages.value.length > 0 && scrollPos + headerHeight >= readerTop.value

  const offsets = pageOffsets.value
  const probe = scrollPos + viewportHeight * 0.4 - readerTop.value
  let low = 0
  let high = offsets.length - 1
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if ((offsets[mid] ?? 0) <= probe) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  currentPageIndex.value = Math.max(0, low)

  // The progress bar is written straight to the element: it changes every frame and
  // would otherwise re-render the header.
  if (progressEl.value) {
    const read = scrollPos + viewportHeight - readerTop.value
    const progress = readerHeight.value > 0 ? read / readerHeight.value : 0
    progressEl.value.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`
  }
}

const scheduleAnchorUpdate = useDebounceFn(() => {
  if (!isActive || !scrollElement.value) {
    return
  }

  const offset = readScrollY()
  if (currentOffset.value !== offset) {
    currentOffset.value = offset
    updateHash(offset)
  }
}, 150)

function onScrollFrame(): void {
  scrollFrame = 0
  const y = readScrollY()
  scrollPos = y
  const delta = y - lastScrollY
  lastScrollY = y
  syncScrollState()

  // Tuck the bar away while reading downward; bring it back on any upward scroll, at the
  // top, and once the pages end.
  const atEdge = y < 80 || y + viewportHeight >= readerTop.value + readerHeight.value
  if (atEdge) {
    barHidden.value = false
  } else if (!programmaticScroll && delta > 6 && inReader.value) {
    barHidden.value = true
    jumpOpen.value = false
  } else if (!programmaticScroll && delta < -6) {
    barHidden.value = false
  }

  scheduleAnchorUpdate()
}

useEventListener(
  window,
  'scroll',
  () => {
    scrollFrame ||= requestAnimationFrame(onScrollFrame)
  },
  { passive: true },
)
useEventListener(window, 'scrollend', () => {
  // scrollend can arrive before the frame that handles the last scroll event; clear the
  // flag a frame later so that frame still sees it.
  requestAnimationFrame(() => {
    programmaticScroll = false
  })
})
useEventListener(window, 'resize', () => {
  measure()
  scheduleAnchorUpdate()
})

onMounted(() => {
  scrollElement.value = globalThis.window
  lastScrollY = readScrollY()
  measure()
  void load()
})

onBeforeUnmount(() => {
  isActive = false
  cancelAnimationFrame(scrollFrame)
  clearTimeout(programmaticTimer)
})

watch([locale, mangaTitle], updateDocumentTitle, { immediate: true })

watch(
  () => route.params.id,
  () => {
    void load()
  },
)

// Pages get their layout a frame after they render; keep the derived state in step.
watch(readerHeight, syncScrollState)

watch(readerWidth, async () => {
  await nextTick()
  await nextFrame()
  measure()
})

watch(jumpOpen, open => {
  if (open) {
    jumpValue.value = currentPageIndex.value + 1
  }
})

onClickOutside(jumpRoot, () => {
  jumpOpen.value = false
})

onKeyStroke(['f', 'Escape'], event => {
  if (!isPlainKey(event)) {
    return
  }
  if (event.key === 'Escape') {
    jumpOpen.value = false
    return
  }
  if (fullscreenSupported.value) {
    void toggleFullscreen()
  }
})

function updateHash(offset: number): void {
  const nextHash = `${HASH_PREFIX}${offset}`
  if (route.hash === nextHash) {
    return
  }

  void router.replace({
    path: route.path,
    query: route.query,
    hash: nextHash,
  })
}

function parseHashOffset(hash: string): number | null {
  if (!hash.startsWith(HASH_PREFIX)) {
    return null
  }

  const value = Number(hash.slice(HASH_PREFIX.length))
  if (!Number.isFinite(value) || value < 0) {
    return null
  }

  return Math.round(value)
}

async function scrollToHash(hash: string): Promise<void> {
  const offset = parseHashOffset(hash)
  if (offset === null) {
    return
  }

  // iOS Safari compatibility: retry after the next tick and frame.
  await nextTick()
  setTimeout(() => {
    scrollToOffset(offset)
    currentOffset.value = offset
  }, 0)
}

function scrollToOffset(offset: number, smooth = false): void {
  // Our own scrolls are not the reader scrolling: keep the bar out of the direction logic
  // until the scroll settles (scrollend, or a timeout where it isn't supported).
  programmaticScroll = true
  barHidden.value = false
  clearTimeout(programmaticTimer)
  programmaticTimer = setTimeout(() => {
    programmaticScroll = false
  }, 1000)
  if (smooth) {
    window.scrollTo({ top: offset, behavior: 'smooth' })
    return
  }

  // Try multiple scroll methods for maximum compatibility.
  window.scrollTo(0, offset)
  window.scrollTo({ top: offset, behavior: 'auto' })
  // Fallback for older browsers and iOS Safari.
  document.documentElement.scrollTop = offset
  document.body.scrollTop = offset
}

function goToPage(index: number, smooth = false): void {
  measure()
  const clamped = Math.min(Math.max(index, 0), pages.value.length - 1)
  const offset = pageOffsets.value[clamped] ?? 0
  scrollToOffset(Math.round(readerTop.value + offset), smooth)
}

function submitJump(): void {
  goToPage(Math.round(jumpValue.value) - 1)
  jumpOpen.value = false
}

function startReading(): void {
  goToPage(0, true)
}

function backToTop(): void {
  scrollToOffset(0, true)
}

function goBack(): void {
  const state = globalThis.history.state as { back?: string | null } | null
  if (state?.back === '/' || state?.back?.startsWith('/?')) {
    router.back()
    return
  }
  void router.push('/')
}

function onReaderClick(event: MouseEvent): void {
  // A tap on the pages toggles the bar, like most mobile readers.
  if (
    event.target instanceof HTMLImageElement ||
    (event.target as HTMLElement).closest?.('.reader__page')
  ) {
    barHidden.value = !barHidden.value
  }
}

function nextFrame(): Promise<void> {
  return new Promise(resolve => {
    globalThis.requestAnimationFrame(() => resolve())
  })
}

function getPageRatio(page: MangaPage): number {
  if (typeof page.width === 'number' && typeof page.height === 'number' && page.height > 0) {
    return page.width / page.height
  }

  if (typeof page.ratio === 'number' && page.ratio > 0) {
    return page.ratio
  }

  return 2 / 3
}

function extractBracketTags(title: string): string[] {
  const matches = title.match(/\[([^\]]+)\]/g)
  if (!matches) {
    return []
  }

  const tags: string[] = []

  for (const match of matches) {
    const content = match.slice(1, -1).trim()

    if (!content) {
      continue
    }

    // Parse nested parentheses and slash-delimited content.
    tags.push(...parseBracketContent(content))
  }

  return [...new Set(tags.filter(tag => tag.length > 0))]
}

function parseBracketContent(content: string): string[] {
  const tags: string[] = []

  // Split on both half-width and full-width slashes first.
  const slashParts = content
    .split(/[/／]/)
    .map(part => part.trim())
    .filter(Boolean)

  for (const part of slashParts) {
    const parenMatch = part.match(/\(([^)]+)\)/)

    if (parenMatch) {
      const outerContent = part.replace(/\([^)]+\)/, '').trim()
      if (outerContent) {
        tags.push(outerContent)
      }

      const innerContent = parenMatch[1]?.trim()
      if (innerContent) {
        tags.push(innerContent)
      }
    } else {
      tags.push(part)
    }
  }

  return tags
}

function pageAspectRatio(page: MangaPage): string {
  return String(getPageRatio(page))
}

async function updateRating(nextRating: number | null): Promise<void> {
  if (ratingUpdating.value || nextRating === mangaRating.value) {
    return
  }

  const mangaId = Number(route.params.id)
  if (!Number.isInteger(mangaId) || mangaId <= 0) {
    return
  }

  const previousRating = mangaRating.value
  mangaRating.value = nextRating
  ratingUpdating.value = true
  ratingError.value = null

  try {
    const response = await updateMangaRating(mangaId, nextRating)
    mangaRating.value = response.rating
  } catch {
    mangaRating.value = previousRating
    ratingError.value = t('rating.updateFailed')
  } finally {
    ratingUpdating.value = false
  }
}
</script>

<template>
  <div class="viewer" :class="`is-width-${readerWidth}`">
    <AppHeader
      :class="{ 'is-reading': inReader }"
      :hidden="barHidden"
      :brand-label="t('viewer.backToList')"
      :on-brand="goBack"
    >
      <template v-if="inReader" #crumb>
        <p class="reader-bar__title" :lang="titleLang" :title="mangaTitle ?? undefined">
          {{ mangaTitle }}
        </p>
      </template>
      <template #actions>
        <div v-if="pages.length > 0" ref="jumpRoot" class="page-jump">
          <button
            type="button"
            class="btn btn--ghost page-jump__trigger tabular"
            :aria-expanded="jumpOpen"
            :aria-label="t('viewer.jumpToPage')"
            :title="t('viewer.jumpToPage')"
            @click="jumpOpen = !jumpOpen"
          >
            <span class="page-jump__current">{{ currentPageIndex + 1 }}</span>
            <span class="page-jump__total">/ {{ pages.length }}</span>
          </button>
          <Transition name="ui-pop">
            <form v-if="jumpOpen" class="popover page-jump__panel" @submit.prevent="submitJump">
              <div class="page-jump__head">
                <span>{{ t('viewer.jumpToPage') }}</span>
                <span class="tabular page-jump__value">{{ jumpValue }} / {{ pages.length }}</span>
              </div>
              <input
                v-model.number="jumpValue"
                type="range"
                class="page-jump__range"
                min="1"
                :max="pages.length"
                step="1"
                :style="{
                  '--fill': `${pages.length > 1 ? ((jumpValue - 1) / (pages.length - 1)) * 100 : 100}%`,
                }"
                :aria-label="t('viewer.jumpToPage')"
              />
              <button type="submit" class="btn btn--primary page-jump__go">
                {{ t('viewer.go') }}
              </button>
            </form>
          </Transition>
        </div>

        <UiSelect
          v-model="readerWidth"
          class="reader-bar__width"
          :options="readerWidthOptions"
          :label="t('viewer.width.label')"
          :icon="IconLayoutColumns"
        />
        <button
          v-if="fullscreenSupported"
          type="button"
          class="btn btn--ghost btn--icon reader-bar__fullscreen"
          :aria-label="isFullscreen ? t('viewer.exitFullscreen') : t('viewer.fullscreen')"
          :title="`${isFullscreen ? t('viewer.exitFullscreen') : t('viewer.fullscreen')} (F)`"
          @click="toggleFullscreen"
        >
          <JIcon :icon="isFullscreen ? IconFullscreenExit : IconFullscreen" />
        </button>
        <ThemeSelect />
      </template>
      <div ref="progressEl" class="reader-bar__progress" aria-hidden="true" />
    </AppHeader>

    <section class="detail" :aria-busy="loading">
      <div v-if="errorMessage" class="notice notice--error" role="alert">
        <JIcon :icon="IconAlertCircle" />
        <span>{{ errorMessage }}</span>
        <RouterLink to="/" class="btn">
          {{ t('viewer.backToList') }}
        </RouterLink>
      </div>

      <div v-else class="detail__grid">
        <div class="cover-frame detail__cover">
          <CoverPlaceholder v-if="coverPath" :hash="coverHash" />
          <img
            v-if="coverPath"
            :key="coverPath"
            :src="coverImageUrl(coverPath)"
            :srcset="coverImageSrcSet(coverPath)"
            :alt="t('list.coverAlt', { title: mangaTitle ?? '' })"
            class="cover-img manga-image"
            @load="markImageLoaded"
            @error="markImageLoaded"
          />
        </div>

        <div class="detail__head">
          <template v-if="loading">
            <div class="skeleton-lines detail__skeleton" aria-hidden="true">
              <span class="skeleton skeleton-line w-24" />
              <span class="skeleton skeleton-line detail__skeleton-title" />
              <span class="skeleton skeleton-line w-1/2" />
              <span class="skeleton skeleton-line w-40" />
            </div>
          </template>
          <template v-else>
            <RouterLink
              v-if="mangaTypeLabel"
              class="detail__category"
              :to="{ path: '/', query: { type: mangaType } }"
            >
              {{ mangaTypeLabel }}
            </RouterLink>
            <h1 class="detail__title" :lang="titleLang">
              {{ mangaTitle ?? t('common.manga') }}
            </h1>
          </template>
        </div>

        <dl v-if="!loading" class="detail__facts">
          <div>
            <dt>{{ t('viewer.length') }}</dt>
            <dd class="tabular">
              {{ pageCountLabel }}
            </dd>
          </div>
          <div v-for="fact in dateFacts" :key="fact.key">
            <dt>{{ fact.label }}</dt>
            <dd class="tabular">
              <time :datetime="fact.iso">{{ fact.text }}</time>
            </dd>
          </div>
          <div>
            <dt>{{ t('rating.label') }}</dt>
            <dd class="detail__rating">
              <StarRating :value="mangaRating" :disabled="ratingDisabled" @change="updateRating" />
              <span v-if="ratingError" class="detail__rating-error">{{ ratingError }}</span>
            </dd>
          </div>
        </dl>

        <div v-if="!loading" class="detail__extra">
          <ul v-if="mangaTagsList.length > 0" class="detail__tags" :aria-label="t('common.tags')">
            <li v-for="tag in mangaTagsList" :key="tag">
              <RouterLink
                class="chip chip--soft"
                :to="{ path: '/', query: { q: tag } }"
                :lang="detectTextLang(tag)"
              >
                # {{ tag }}
              </RouterLink>
            </li>
          </ul>

          <div v-if="pages.length > 0" class="detail__actions">
            <button type="button" class="btn btn--primary detail__read" @click="startReading">
              <JIcon :icon="IconBookOpen" />
              {{ t('viewer.startReading') }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <div v-if="!errorMessage && !loading && pages.length === 0" class="reader-empty">
      {{ t('viewer.empty') }}
    </div>

    <div
      v-if="!errorMessage && !loading && pages.length > 0"
      ref="readerEl"
      class="reader"
      @click="onReaderClick"
    >
      <Waterfall
        ref="waterfall"
        :items="waterfallItems"
        :cols="1"
        :gap="0"
        :range-expand="2000"
        :item-padding="{ x: 0, y: 0 }"
        :scroll-element="scrollElement"
      >
        <div v-for="(page, index) in pages" :key="page.id" class="reader__page">
          <div class="reader__frame" :style="{ aspectRatio: pageAspectRatio(page) }">
            <div class="reader__placeholder">
              <span class="tabular">{{ index + 1 }}</span>
            </div>
            <img
              v-if="readyPages.has(index)"
              :src="pageUrls[index]"
              :alt="t('viewer.pageAlt', { index: index + 1 })"
              class="manga-image reader__img"
              decoding="async"
              @load="markImageLoaded"
              @error="markImageLoaded"
            />
          </div>
        </div>
      </Waterfall>

      <footer class="reader-end">
        <p class="reader-end__label">
          {{ t('viewer.finished') }}
        </p>
        <p class="reader-end__title" :lang="titleLang">
          {{ mangaTitle }}
        </p>
        <div class="reader-end__actions">
          <button type="button" class="btn" @click="backToTop">
            <JIcon :icon="IconArrowUp" />
            {{ t('viewer.backToTop') }}
          </button>
          <button type="button" class="btn btn--primary" @click="goBack">
            <JIcon :icon="IconArrowLeft" />
            {{ t('viewer.backToList') }}
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.viewer {
  /* The detail block and the pages share one column; the page-width setting moves both. */
  --col-max: 960px;
  --column: min(100% - 2 * var(--gutter), var(--col-max));
  --reader-max: 960px;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--bg);
}

.viewer.is-width-narrow {
  --col-max: 720px;
  --reader-max: 720px;
}

.viewer.is-width-full {
  --col-max: 72rem;
  --reader-max: 100%;
}

/* ---------- Reader bar ---------- */
.reader-bar__title {
  overflow: hidden;
  color: var(--ink);
  font-size: 0.875rem;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reader-bar__progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: var(--accent);
  transform-origin: left;
  opacity: 0;
  transition:
    transform 120ms linear,
    opacity 200ms ease;
}

.is-reading .reader-bar__progress {
  opacity: 1;
}

/* Re-blurring full-page artwork every frame is costly; use a plain scrim while reading. */
.is-reading::before {
  background: var(--bg);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

@media (max-width: 639px) {
  .reader-bar__width {
    display: none;
  }
}

/* ---------- Page jump ---------- */
.page-jump {
  position: relative;
}

.page-jump__trigger {
  gap: 0.2rem;
  /* Same 9px side inset as the icon buttons, so every item in the cluster is 20px apart. */
  padding: 0 var(--icon-inset);
}

.page-jump__current {
  color: var(--ink);
  font-weight: 600;
}

.page-jump__total {
  color: var(--muted);
  font-weight: 400;
}

.page-jump__panel {
  display: grid;
  gap: 0.875rem;
  width: min(18rem, calc(100vw - 1.5rem));
  padding: 0.875rem;
}

.page-jump__head {
  display: flex;
  justify-content: space-between;
  color: var(--muted);
  font-size: 0.8125rem;
}

.page-jump__value {
  color: var(--ink);
  font-weight: 600;
}

.page-jump__range {
  --fill: 0%;
  width: 100%;
  height: 1.25rem;
  margin: 0;
  background: transparent;
  appearance: none;
  -webkit-appearance: none;
  cursor: pointer;
}

.page-jump__range::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--accent) var(--fill),
    var(--surface-hover) var(--fill)
  );
}

.page-jump__range::-moz-range-track {
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--accent) var(--fill),
    var(--surface-hover) var(--fill)
  );
}

.page-jump__range::-webkit-slider-thumb {
  width: 18px;
  height: 18px;
  margin-top: -7px;
  border: 2px solid var(--bg-elevated);
  border-radius: 50%;
  background: var(--accent);
  box-shadow: var(--shadow-sm);
  -webkit-appearance: none;
}

.page-jump__range::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border: 2px solid var(--bg-elevated);
  border-radius: 50%;
  background: var(--accent);
}

.page-jump__go {
  width: 100%;
}

/* ---------- Detail ---------- */
.detail {
  container: detail / inline-size;
  width: var(--column);
  margin: 0 auto;
  padding: 1.5rem 0 2rem;
}

.detail__grid {
  display: grid;
  grid-template-areas:
    'cover head'
    'facts facts'
    'extra extra';
  grid-template-columns: 7.5rem minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

@container detail (min-width: 560px) {
  .detail__grid {
    grid-template-areas:
      'cover head'
      'cover facts'
      'cover extra';
    grid-template-rows: auto auto 1fr;
    grid-template-columns: 11rem minmax(0, 1fr);
    gap: 1.25rem 2rem;
  }
}

@container detail (min-width: 800px) {
  .detail__grid {
    grid-template-columns: 14rem minmax(0, 1fr);
    column-gap: 2.5rem;
  }
}

@media (min-width: 640px) {
  .detail {
    padding: 2rem 0 3rem;
  }
}

.detail__cover {
  grid-area: cover;
  box-shadow: var(--shadow-md);
}

.detail__head,
.detail__extra {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
  min-width: 0;
}

.detail__head {
  grid-area: head;
}

.detail__extra {
  grid-area: extra;
  gap: 1rem;
}

.detail__skeleton {
  width: 100%;
  --skeleton-line-height: 1rem;
  --skeleton-line-gap: 0.875rem;
}

.detail__skeleton-title {
  height: 2.25rem;
}

.detail__category {
  /* Tight line box so the cap height sits on the cover's top edge. */
  margin-top: -0.1em;
  color: var(--accent);
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.02em;
}

.detail__title {
  color: var(--ink);
  font-size: clamp(1.25rem, 1rem + 1.5vw, 2.125rem);
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}

.detail__facts {
  grid-area: facts;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 2rem;
  margin: 0;
}

.detail__facts > div {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.detail__facts dt {
  color: var(--faint);
  font-size: 0.75rem;
}

.detail__facts dd {
  display: flex;
  align-items: center;
  min-height: 2rem;
  margin: 0;
  color: var(--ink-soft);
  font-size: 0.9375rem;
  font-weight: 500;
}

.detail__rating {
  gap: 0.5rem;
  margin-left: -0.375rem !important;
}

.detail__rating-error {
  color: var(--danger);
  font-size: 0.75rem;
}

.detail__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.detail__actions {
  display: flex;
  align-self: stretch;
  gap: 0.5rem;
}

@container detail (min-width: 560px) {
  .detail__actions {
    align-self: flex-start;
    margin-top: 0.5rem;
  }
}

.detail__read {
  height: 2.75rem;
  padding: 0 1.5rem;
  font-size: 0.9375rem;
}

@container detail (max-width: 559px) {
  .detail__read {
    flex: 1;
  }
}

/* ---------- Reader ---------- */
.reader {
  max-width: var(--reader-max);
  margin: 0 auto;
  background: var(--reader-bg);
  transition: max-width 220ms var(--ease-out);
}

.reader__page {
  cursor: default;
}

.reader__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-muted);
  color: var(--faint);
  font-size: 1.5rem;
  font-weight: 600;
  animation: skeleton-pulse 1.6s ease-in-out infinite;
}

.reader__frame {
  position: relative;
  width: 100%;
}

.reader__img {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* Loading state is a class on the image, so a loaded page re-renders nothing. */
.reader__frame:has(> .reader__img.is-loaded) .reader__placeholder {
  display: none;
}

.reader-empty {
  max-width: 72rem;
  margin: 0 auto;
  padding: 3rem 1rem;
  color: var(--muted);
  text-align: center;
}

.reader-end {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 4rem 1rem calc(4rem + env(safe-area-inset-bottom));
  background: var(--bg);
  text-align: center;
}

.reader-end__label {
  color: var(--accent);
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.reader-end__title {
  max-width: 36rem;
  color: var(--ink);
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.4;
}

.reader-end__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
  margin-top: 1rem;
}
</style>
