import { describe, expect, it } from 'vitest'
import { epubThemeRules } from './epubThemes'

describe('epubThemeRules', () => {
  it('scopes every rule to the theme class so stale theme sheets cannot win', () => {
    for (const name of ['light', 'dark', 'sepia'] as const) {
      const selectors = Object.keys(epubThemeRules(name)).flatMap((selector) => selector.split(','))
      expect(selectors.length).toBeGreaterThan(0)
      for (const selector of selectors) {
        expect(selector.trim().startsWith(`body.${name}`)).toBe(true)
      }
    }
  })

  it('uses the theme colors', () => {
    expect(epubThemeRules('dark')[`body.dark`]).toMatchObject({
      color: '#F2EEE7 !important',
      background: '#121110 !important',
    })
    expect(epubThemeRules('light')[`body.light`]).toMatchObject({
      background: '#F7F4EE !important',
    })
  })
})
