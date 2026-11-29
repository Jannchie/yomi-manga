const formatters = new Map<string, Intl.DateTimeFormat>()

/** A calendar date (local time) for a ms timestamp, e.g. 2026/11/30 in zh and ja. */
export function formatDate(timestamp: number, locale: string): string {
  let formatter = formatters.get(locale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    formatters.set(locale, formatter)
  }
  return formatter.format(timestamp)
}

/** `YYYY-MM-DD` (local time) for a `<time datetime>` attribute. */
export function isoDate(timestamp: number): string {
  const date = new Date(timestamp)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
