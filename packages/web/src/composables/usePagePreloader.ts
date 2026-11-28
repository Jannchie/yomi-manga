import type { Ref } from 'vue'

import { onScopeDispose, shallowRef, watch } from 'vue'

export interface PagePreloaderOptions {
  /** Most image downloads running at once. */
  concurrency?: number
  /** Pages below the current one to fetch ahead. */
  ahead?: number
  /** Pages above the current one to keep fetching (scrolling back loads on demand). */
  behind?: number
}

/**
 * Downloads reader pages in priority order, independent of what the virtual list has
 * rendered: the current page first, then the next few, at most `concurrency` at a time.
 * Requests that fall out of the window are aborted. `ready` holds the indices whose
 * image is in the browser cache, so the page's <img> can be given its src then and
 * paints straight from cache.
 */
export function usePagePreloader(
  urls: Ref<string[]>,
  current: Ref<number>,
  { concurrency = 3, ahead = 3, behind = 1 }: PagePreloaderOptions = {},
) {
  const ready = shallowRef<ReadonlySet<number>>(new Set())
  const inflight = new Map<number, { image: HTMLImageElement; listeners: AbortController }>()

  /** Indices to fetch, most important first. */
  function wanted(): number[] {
    const count = urls.value.length
    const center = Math.min(Math.max(current.value, 0), count - 1)
    const order: number[] = []
    for (let index = center; index <= center + ahead && index < count; index += 1) {
      order.push(index)
    }
    for (let index = center - 1; index >= center - behind && index >= 0; index -= 1) {
      order.push(index)
    }
    return order
  }

  function abort(index: number): void {
    const request = inflight.get(index)
    if (request) {
      request.listeners.abort()
      // Clearing src cancels the download.
      request.image.src = ''
      inflight.delete(index)
    }
  }

  function settle(index: number): void {
    inflight.delete(index)
    ready.value = new Set(ready.value).add(index)
    pump()
  }

  function pump(): void {
    const order = wanted()
    const window = new Set(order)
    for (const index of inflight.keys()) {
      if (!window.has(index)) {
        abort(index)
      }
    }

    for (const [rank, index] of order.entries()) {
      if (inflight.size >= concurrency) {
        break
      }
      if (ready.value.has(index) || inflight.has(index)) {
        continue
      }
      const image = new Image()
      const listeners = new AbortController()
      image.decoding = 'async'
      image.fetchPriority = rank === 0 ? 'high' : 'low'
      // A failed page is still handed to its <img>, which shows the broken state.
      image.addEventListener('load', () => settle(index), { signal: listeners.signal })
      image.addEventListener('error', () => settle(index), { signal: listeners.signal })
      image.src = urls.value[index] ?? ''
      inflight.set(index, { image, listeners })
    }
  }

  function reset(): void {
    for (const index of inflight.keys()) {
      abort(index)
    }
    ready.value = new Set()
  }

  watch(urls, () => {
    reset()
    pump()
  })
  watch(current, pump)
  onScopeDispose(reset)

  return { ready, pump }
}
