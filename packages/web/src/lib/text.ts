const kanaPattern = /[\p{Script=Hiragana}\p{Script=Katakana}]/u
const hanPattern = /\p{Script=Han}/u

/**
 * Titles mix Japanese and Chinese freely. Mark strings with kana as Japanese and
 * Han-only strings as Chinese so the browser picks matching glyph forms; other text
 * keeps the page language.
 */
export function detectTextLang(text: string | null | undefined): 'ja' | 'zh-Hans' | undefined {
  if (!text) {
    return undefined
  }
  if (kanaPattern.test(text)) {
    return 'ja'
  }
  if (hanPattern.test(text)) {
    return 'zh-Hans'
  }
  return undefined
}
