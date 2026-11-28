/**
 * True for a bare key press meant for a page shortcut: no modifier held and focus is
 * not in a text field.
 */
export function isPlainKey(event: KeyboardEvent): boolean {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) {
    return false
  }
  const target = event.target
  return !(
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/** @load / @error handler that reveals an image by class, without touching reactive state. */
export function markImageLoaded(event: Event): void {
  if (event.target instanceof HTMLElement) {
    event.target.classList.add('is-loaded')
  }
}
