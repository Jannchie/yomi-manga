import { codec, init, toSvgSync } from 'arthash'
// Explicit URL: Vite's dep pre-bundling breaks arthash's own `new URL(..., import.meta.url)`.
import wasmUrl from 'arthash/wasm/pkg/arthash_wasm_bg.wasm?url'

/** Must match `COVER_HASH_CODEC` in packages/api/src/lib/cover-hash.ts. */
const COVER_HASH_CODEC = codec.circle({ n: 24 })

/** Long edge of the SVG viewBox; integer coordinates at this size keep the markup short. */
const SVG_BASE_SIZE = 96

let wasmReady = false
const wasmLoading = init(wasmUrl).then(
  () => {
    wasmReady = true
  },
  (error: unknown) => {
    console.warn('arthash wasm failed to load; cover placeholders disabled', error)
  },
)
const urlCache = new Map<string, string | null>()

/** Resolves once placeholders can be rendered synchronously (or never will be). */
export function whenCoverHashReady(): Promise<void> {
  return wasmLoading
}

export function isCoverHashReady(): boolean {
  return wasmReady
}

/** SVG data URL for a base64url cover hash, or null when the wasm isn't loaded or the hash is bad. */
export function coverPlaceholderUrl(hash: string): string | null {
  if (!wasmReady) {
    return null
  }

  const cached = urlCache.get(hash)
  if (cached !== undefined) {
    return cached
  }

  let url: string | null = null
  try {
    const svg = toSvgSync(decodeBase64Url(hash), COVER_HASH_CODEC, { baseSize: SVG_BASE_SIZE })
    url = `data:image/svg+xml,${encodeURIComponent(svg)}`
  } catch {
    url = null
  }
  urlCache.set(hash, url)
  return url
}

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}
