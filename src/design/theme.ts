import { ref } from 'vue'

export type HlTheme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'hl-theme'
const LIGHT_THEME_COLOR = '#F5F6FB'
const DARK_THEME_COLOR = '#0C101C'

const readInitialTheme = (): HlTheme => {
    if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark') {
        return 'dark'
    }
    if (typeof window !== 'undefined') {
        try {
            return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light'
        } catch {
            return 'light'
        }
    }
    return 'light'
}

export const currentTheme = ref<HlTheme>(readInitialTheme())

const syncThemeColorMeta = (theme: HlTheme): void => {
    if (typeof document === 'undefined') return
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
        meta = document.createElement('meta')
        meta.name = 'theme-color'
        document.head.appendChild(meta)
    }
    meta.content = theme === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
}

/** Apply Sunlit Campus (light) or Neon Campus (dark) and persist selection. */
export const setTheme = (theme: HlTheme): void => {
    currentTheme.value = theme
    if (typeof document !== 'undefined') {
        if (theme === 'dark') {
            document.documentElement.dataset.theme = 'dark'
        } else {
            delete document.documentElement.dataset.theme
        }
        syncThemeColorMeta(theme)
    }
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(THEME_STORAGE_KEY, theme)
        } catch {
            // Ignore storage write failures in restricted browsing modes.
        }
    }
}

export const getTheme = (): HlTheme => currentTheme.value

export const toggleTheme = (): HlTheme => {
    const next: HlTheme = currentTheme.value === 'dark' ? 'light' : 'dark'
    setTheme(next)
    return next
}
