export const EPUB_THEMES = {
  light: { color: '#1C1A17', background: '#F7F4EE' },
  dark: { color: '#F2EEE7', background: '#121110' },
  sepia: { color: '#5B4636', background: '#F4ECD8' },
} as const

export type EpubThemeName = keyof typeof EPUB_THEMES

export function epubThemeRules(name: EpubThemeName): Record<string, Record<string, string>> {
  const colors = EPUB_THEMES[name]
  return {
    [`body.${name}`]: {
      color: `${colors.color} !important`,
      background: `${colors.background} !important`,
      'line-height': '1.6',
    },
    [`body.${name} a, body.${name} a:visited`]: { color: 'inherit !important' },
  }
}
