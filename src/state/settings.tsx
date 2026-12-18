import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { BookSort } from '../lib/library'

export type ThemePreference = 'system' | 'light' | 'dark' | 'sepia'

interface Settings {
  theme: ThemePreference
  fontScale: number
  librarySort: BookSort
}

interface SettingsValue extends Settings {
  setTheme: (theme: ThemePreference) => void
  setFontScale: (scale: number) => void
  setLibrarySort: (sort: BookSort) => void
}

const KEY = 'dread.settings'
const DEFAULTS: Settings = { theme: 'system', fontScale: 1, librarySort: 'RECENT' }
const SettingsContext = createContext<SettingsValue | null>(null)

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

function persist(settings: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    return
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load)

  useEffect(() => {
    const root = document.documentElement
    if (settings.theme === 'system') delete root.dataset.theme
    else root.dataset.theme = settings.theme
    persist(settings)
  }, [settings])

  const setTheme = useCallback(
    (theme: ThemePreference) => setSettings((current) => ({ ...current, theme })),
    [],
  )
  const setFontScale = useCallback(
    (fontScale: number) =>
      setSettings((current) => ({
        ...current,
        fontScale: Math.min(1.8, Math.max(0.7, fontScale)),
      })),
    [],
  )

  const setLibrarySort = useCallback(
    (librarySort: BookSort) => setSettings((current) => ({ ...current, librarySort })),
    [],
  )

  const value = useMemo(
    () => ({ ...settings, setTheme, setFontScale, setLibrarySort }),
    [settings, setTheme, setFontScale, setLibrarySort],
  )
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsValue {
  const value = useContext(SettingsContext)
  if (!value) throw new Error('useSettings must be used inside SettingsProvider')
  return value
}

export function resolvedTheme(theme: ThemePreference): 'light' | 'dark' | 'sepia' {
  if (theme !== 'system') return theme
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}
