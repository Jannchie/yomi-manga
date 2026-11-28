import { createGlobalState, useColorMode } from '@vueuse/core'

/**
 * Theme mode shared app-wide: 'auto' follows the system. useColorMode persists the
 * choice and writes the resolved theme to <html data-theme>, which sets color-scheme.
 */
export const useTheme = createGlobalState(() =>
  useColorMode({ attribute: 'data-theme', storageKey: 'yomi-theme', initialValue: 'auto' }),
)
