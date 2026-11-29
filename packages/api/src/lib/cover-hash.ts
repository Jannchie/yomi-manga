import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { codec, encode, init } from 'arthash'
import sharp from 'sharp'

/**
 * Cover placeholders are arthash circle hashes (24 circles, RGB-565, 102 bytes). The web
 * client decodes with the same codec, so changing it means re-hashing every cover.
 */
export const COVER_HASH_CODEC = codec.circle({ n: 24 })

/** Hashes describe the 2:3 centre crop the cover thumbnails use (`fit=cover`, 480×720). */
const THUMB_WIDTH = 32
const THUMB_HEIGHT = 48

let ready: Promise<void> | null = null

function ensureWasm(): Promise<void> {
  if (!ready) {
    // arthash's wasm-bindgen glue fetches the .wasm by URL, which Node can't do for file://.
    const require = createRequire(import.meta.url)
    const wasmPath = require.resolve('arthash/wasm/pkg/arthash_wasm_bg.wasm')
    ready = init(readFileSync(wasmPath))
  }
  return ready
}

/** Returns the base64url cover hash for an image file, or null if it can't be decoded. */
export async function computeCoverHash(filePath: string): Promise<string | null> {
  try {
    await ensureWasm()
    const { data, info } = await sharp(filePath, { failOn: 'none' })
      .resize({ width: THUMB_WIDTH, height: THUMB_HEIGHT, fit: 'cover' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const hash = await encode(new Uint8Array(data), info.width, info.height, COVER_HASH_CODEC)
    return Buffer.from(hash).toString('base64url')
  } catch (error) {
    console.warn(`Failed to compute cover hash: ${filePath}`)
    console.warn(error)
    return null
  }
}
