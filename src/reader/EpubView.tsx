import ePub, { type Book as EpubBook, type Rendition } from 'epubjs'
import { useEffect, useRef, useState } from 'react'
import { resolvedTheme } from '../state/settings'
import { EPUB_THEMES, epubThemeRules, type EpubThemeName } from './epubThemes'
import type { ReaderViewProps } from './types'

const SWIPE_DISTANCE = 50

interface RelocatedLocation {
  start: { cfi: string; percentage: number }
}

export function EpubView({
  data,
  initialLocator,
  jump,
  theme,
  fontScale,
  onLocation,
  onReady,
  onTapCenter,
}: ReaderViewProps) {
  const host = useRef<HTMLDivElement>(null)
  const [book, setBook] = useState<EpubBook | null>(null)
  const [rendition, setRendition] = useState<Rendition | null>(null)
  const [locationsReady, setLocationsReady] = useState(false)
  const callbacks = useRef({ onLocation, onReady, onTapCenter })

  useEffect(() => {
    callbacks.current = { onLocation, onReady, onTapCenter }
  }, [onLocation, onReady, onTapCenter])

  useEffect(() => {
    const element = host.current
    if (!element) return
    const epub = ePub(data.slice(0))
    const view = epub.renderTo(element, {
      width: '100%',
      height: '100%',
      flow: 'paginated',
      spread: 'auto',
      minSpreadWidth: 1000,
    })
    for (const name of Object.keys(EPUB_THEMES) as EpubThemeName[]) {
      view.themes.register(name, epubThemeRules(name))
    }
    let locationsLoaded = false
    let touchX: number | null = null

    let currentCfi: string | null = null
    const report = (cfi: string, fallbackPercentage: number) => {
      currentCfi = cfi
      if (!locationsLoaded) {
        callbacks.current.onLocation({ locator: cfi, percentage: fallbackPercentage })
        return
      }
      const totalPages = Math.max(1, epub.locations.length())
      const page = Math.min(
        totalPages,
        Math.max(1, Number(epub.locations.locationFromCfi(cfi)) + 1),
      )
      callbacks.current.onLocation({
        locator: cfi,
        percentage: epub.locations.percentageFromCfi(cfi),
        page,
        totalPages,
      })
    }

    view.on('relocated', (location: RelocatedLocation) =>
      report(location.start.cfi, location.start.percentage),
    )
    view.on('click', (event: MouseEvent) => {
      const width = element.clientWidth || 1
      const x = (event.clientX % width) / width
      if (x < 0.25) void view.prev()
      else if (x > 0.75) void view.next()
      else callbacks.current.onTapCenter()
    })
    view.on('touchstart', (event: TouchEvent) => {
      touchX = event.changedTouches[0]?.screenX ?? null
    })
    view.on('touchend', (event: TouchEvent) => {
      const endX = event.changedTouches[0]?.screenX
      if (touchX === null || endX === undefined) return
      const delta = endX - touchX
      touchX = null
      if (delta < -SWIPE_DISTANCE) void view.next()
      else if (delta > SWIPE_DISTANCE) void view.prev()
    })
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return
      if (['ArrowRight', 'PageDown', ' '].includes(event.key)) {
        event.preventDefault()
        void view.next()
      } else if (['ArrowLeft', 'PageUp'].includes(event.key)) {
        event.preventDefault()
        void view.prev()
      }
    }
    view.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape')
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      else onKey(event)
    })
    window.addEventListener('keydown', onKey)

    void view.display(initialLocator ?? undefined).then(() => callbacks.current.onReady())
    void epub.ready
      .then(() => epub.locations.generate(1600))
      .then(() => {
        locationsLoaded = true
        setLocationsReady(true)
        if (currentCfi) report(currentCfi, 0)
      })

    setBook(epub)
    setRendition(view)
    return () => {
      window.removeEventListener('keydown', onKey)
      view.destroy()
      epub.destroy()
    }
  }, [data, initialLocator])

  useEffect(() => {
    if (!rendition) return
    rendition.themes.select(resolvedTheme(theme))
  }, [rendition, theme])

  useEffect(() => {
    rendition?.themes.fontSize(`${Math.round(fontScale * 100)}%`)
  }, [rendition, fontScale])

  useEffect(() => {
    if (!jump || !rendition || !book) return
    if (jump.locator && jump.locator.startsWith('epubcfi(')) void rendition.display(jump.locator)
    else if (jump.percentage !== undefined && locationsReady)
      void rendition.display(book.locations.cfiFromPercentage(jump.percentage))
  }, [jump, rendition, book, locationsReady])

  return <div className="epub-stage" ref={host} />
}
