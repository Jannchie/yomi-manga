const rawBase = import.meta.env.VITE_API_BASE ?? 'http://localhost:4347'
const apiBase = rawBase.replace(/\/$/, '')

export interface MangaListItem {
  id: number
  title: string
  coverPath: string | null
  /** arthash of the cover (base64url), null until it has been computed. */
  coverHash: string | null
  /** When the manga entered the library (ms); null until backfilled. */
  ingestedAt: number | null
  /** Release date on the source site (ms). */
  publishedAt: number | null
  type: string | null
  tags: string[] | null
  rating: number | null
}

export interface MangaMeta {
  id: number
  title: string
  slug: string
  type: string | null
  tags: string[] | null
  meta: string | null
  rating: number | null
  coverHash: string | null
  ingestedAt: number | null
  publishedAt: number | null
}

export interface MangaPage {
  id: number
  mangaId: number
  pageIndex: number
  path: string
  width: number | null
  height: number | null
  ratio: number | null
}

export interface Paginated<T> {
  data: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface ImageOptions {
  width?: number
  height?: number
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside'
  format?: 'auto' | 'avif' | 'jpeg' | 'png' | 'webp'
  quality?: number
}

export function buildImageUrl(path: string, options: ImageOptions = {}): string {
  const params = new URLSearchParams({ path })
  if (typeof options.width === 'number' && options.width > 0) {
    params.set('w', String(Math.round(options.width)))
  }
  if (typeof options.height === 'number' && options.height > 0) {
    params.set('h', String(Math.round(options.height)))
  }
  if (options.fit) {
    params.set('fit', options.fit)
  }
  if (options.format) {
    params.set('format', options.format)
  }
  if (typeof options.quality === 'number' && options.quality > 0) {
    params.set('q', String(Math.round(options.quality)))
  }
  return `${apiBase}/image?${params.toString()}`
}

/** Pages wider than this (spreads, oversized scans) are downscaled; the rest are served as-is. */
const READER_DOWNSCALE_ABOVE = 2400

/**
 * URL for a reader page. Resizing costs the server ~1s of CPU per page, far more than
 * sending the original, so only oversized pages get a 1600px WebP. The query must stay
 * exactly `path=…&w=1600&format=webp&q=80` (or bare `path=…`): the server's prefetch and
 * cache warm-up build the same URLs.
 */
export function readerPageUrl(page: Pick<MangaPage, 'path' | 'width'>): string {
  if (typeof page.width === 'number' && page.width > READER_DOWNSCALE_ABOVE) {
    return buildImageUrl(page.path, { width: 1600, format: 'webp', quality: 80 })
  }
  return buildImageUrl(page.path)
}

/** Cover thumbnails share one URL shape everywhere so the list and detail views hit the same cache entry. */
export function coverImageUrl(path: string, scale = 1): string {
  const width = Math.round(480 * scale)
  const height = Math.round(width * 1.5)
  return buildImageUrl(path, {
    width,
    height,
    fit: 'cover',
    format: 'auto',
    quality: 75,
  })
}

export function coverImageSrcSet(path: string): string {
  return `${coverImageUrl(path)} 1x, ${coverImageUrl(path, 2)} 2x`
}

export async function fetchMangaPage(
  page: number,
  pageSize: number,
  type?: string | null,
  search?: string | null,
): Promise<Paginated<MangaListItem>> {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  })
  if (type) {
    params.set('type', type)
  }
  if (search) {
    params.set('q', search)
  }
  return fetchJson(`/manga?${params.toString()}`)
}

export async function fetchMangaPages(mangaId: number): Promise<MangaPage[]> {
  const response = await fetchJson<{ data: MangaPage[] }>(`/manga/${mangaId}/pages`)
  return response.data
}

export async function fetchMangaMeta(mangaId: number): Promise<MangaMeta> {
  return fetchJson(`/manga/${mangaId}`)
}

export async function fetchMangaTypes(): Promise<string[]> {
  const response = await fetchJson<{ data: string[] }>('/manga/types')
  return response.data
}

export async function updateMangaRating(
  mangaId: number,
  rating: number | null,
): Promise<{ rating: number | null }> {
  return fetchJson(`/manga/${mangaId}/rating`, {
    method: 'POST',
    body: JSON.stringify({ rating }),
  })
}

async function fetchJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${apiBase}${path}`, { ...init, headers })
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`)
  }
  return response.json() as Promise<T>
}
