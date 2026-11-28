import { ref, watch } from 'vue'

export const themeModes = ['system', 'light', 'dark'] as const
export type ThemeMode = (typeof themeModes)[number]

const storageKey = 'yomi-theme'

function readStoredTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(storageKey)
    if (stored === 'light' || stored === 'dark') {
      return stored
    }
  } catch {
    // Storage can be unavailable (private mode); fall back to the system theme.
  }
  return 'system'
}

export const themeMode = ref<ThemeMode>(readStoredTheme())

/** Keep <html data-theme> and storage in sync with the chosen mode. */
export function initTheme(): void {
  watch(
    themeMode,
    mode => {
      const root = document.documentElement
      if (mode === 'system') {
        delete root.dataset.theme
      } else {
        root.dataset.theme = mode
      }

      try {
        if (mode === 'system') {
          localStorage.removeItem(storageKey)
        } else {
          localStorage.setItem(storageKey, mode)
        }
      } catch {
        // Ignore storage failures.
      }
    },
    { immediate: true },
  )
}
