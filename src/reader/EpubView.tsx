import ePub, { type Book as EpubBook, type Contents, type Rendition } from 'epubjs'
import { useEffect, useRef, useState } from 'react'
import { resolvedTheme } from '../state/settings'
import { EPUB_THEMES, epubThemeRules, type EpubThemeName } from './epubThemes'
import { estimatedPercentage, sectionAt } from './epubProgress'
import { readerKey } from './keys'
import type { Box } from './placement'
import type { ReaderViewProps } from './types'

const SWIPE_DISTANCE = 50
const HIGHLIGHT_CLASS = 'quote-highlight'

interface RelocatedLocation {
  start: { cfi: string; index: number; displayed: { page: number; total: number } }
}

const LOCATION_CHARS = 1600

const sectionCount = (epub: EpubBook) => (epub.spine as unknown as { length?: number }).length ?? 0

function frameOffset(contents: Contents): { top: number; left: number } {
  const frame = contents.window.frameElement?.getBoundingClientRect()
  return { top: frame?.top ?? 0, left: frame?.left ?? 0 }
}

function selectedText(event: Event): string {
  const target = event.target
  const doc = target instanceof Node ? (target.ownerDocument ?? (target as Document)) : null
  return doc?.getSelection()?.toString().trim() ?? ''
}

export function EpubView({
  data,
  initialLocator,
  locations,
  jump,
  theme,
  fontScale,
  onLocation,
  onReady,
  onTapCenter,
  quotes,
  onSelection,
  onQuoteOpen,
}: ReaderViewProps) {
  const host = useRef<HTMLDivElement>(null)
  const [book, setBook] = useState<EpubBook | null>(null)
  const [rendition, setRendition] = useState<Rendition | null>(null)
  const [locationsReady, setLocationsReady] = useState(false)
  const callbacks = useRef({
    onLocation,
    onReady,
    onTapCenter,
    onSelection,
    onQuoteOpen,
    locations,
  })
  const quoteIds = useRef(new Map<string, string>())
  const highlighted = useRef(new Set<string>())
  const markHit = useRef(false)

  useEffect(() => {
    callbacks.current = { onLocation, onReady, onTapCenter, onSelection, onQuoteOpen, locations }
  }, [onLocation, onReady, onTapCenter, onSelection, onQuoteOpen, locations])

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
    let selecting = false
    highlighted.current = new Set()

    let current: RelocatedLocation['start'] | null = null
    const report = (start: RelocatedLocation['start']) => {
      current = start
      const cfi = start.cfi
      if (!locationsLoaded) {
        callbacks.current.onLocation({
          locator: cfi,
          percentage: estimatedPercentage({
            section: start.index,
            sections: sectionCount(epub),
            page: start.displayed.page,
            pages: start.displayed.total,
          }),
        })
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

    const clearSelection = () => {
      if (!selecting) return
      selecting = false
      callbacks.current.onSelection(null)
    }

    view.on('relocated', (location: RelocatedLocation) => {
      clearSelection()
      report(location.start)
    })
    view.on('selected', (cfiRange: string, contents: Contents) => {
      const range = contents.window.getSelection()?.getRangeAt(0)
      const text = range?.toString().replace(/\s+/g, ' ').trim()
      if (!range || !text) return
      const rect = range.getBoundingClientRect()
      const offset = frameOffset(contents)
      selecting = true
      callbacks.current.onSelection({
        text,
        anchor: cfiRange,
        rect: {
          top: rect.top + offset.top,
          bottom: rect.bottom + offset.top,
          left: rect.left + offset.left,
          right: rect.right + offset.left,
        },
        clear: () => contents.window.getSelection()?.removeAllRanges(),
      })
    })
    view.hooks.content.register((contents: Contents) => {
      contents.document.addEventListener('selectionchange', () => {
        if (contents.window.getSelection()?.isCollapsed ?? true) clearSelection()
      })
    })
    view.on('click', (event: MouseEvent) => {
      markHit.current = false
      if (selectedText(event)) return
      window.setTimeout(() => {
        if (markHit.current) {
          markHit.current = false
          return
        }
        const width = element.clientWidth || 1
        const x = (event.clientX % width) / width
        if (x < 0.25) void view.prev()
        else if (x > 0.75) void view.next()
        else callbacks.current.onTapCenter()
      })
    })
    view.on('touchstart', (event: TouchEvent) => {
      touchX = event.changedTouches[0]?.screenX ?? null
    })
    view.on('touchend', (event: TouchEvent) => {
      const endX = event.changedTouches[0]?.screenX
      if (touchX === null || endX === undefined || selectedText(event)) return
      const delta = endX - touchX
      touchX = null
      if (delta < -SWIPE_DISTANCE) void view.next()
      else if (delta > SWIPE_DISTANCE) void view.prev()
    })
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return
      const action = readerKey(event)
      if (action === 'next' || action === 'down') {
        event.preventDefault()
        void view.next()
      } else if (action === 'prev' || action === 'up') {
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
    let cancelled = false
    void epub.ready
      .then(async () => {
        const shared = await callbacks.current.locations?.load().catch(() => null)
        if (cancelled) return
        if (shared) {
          epub.locations.load(JSON.stringify(shared))
          return
        }
        await epub.locations.generate(LOCATION_CHARS)
        if (!cancelled)
          callbacks.current.locations?.save(JSON.parse(epub.locations.save()) as string[])
      })
      .then(() => {
        if (cancelled) return
        locationsLoaded = true
        setLocationsReady(true)
        if (current) report(current)
      })
      .catch(() => undefined)

    setBook(epub)
    setRendition(view)
    return () => {
      cancelled = true
      window.removeEventListener('keydown', onKey)
      view.destroy()
      epub.destroy()
    }
  }, [data, initialLocator])

  useEffect(() => {
    if (!rendition) return
    const wanted = new Map<string, string>()
    for (const quote of quotes) {
      if (quote.anchor.startsWith('epubcfi(')) wanted.set(quote.anchor, quote.id)
    }
    quoteIds.current = wanted
    for (const cfi of highlighted.current) {
      if (wanted.has(cfi)) continue
      rendition.annotations.remove(cfi, 'highlight')
      highlighted.current.delete(cfi)
    }
    for (const cfi of wanted.keys()) {
      if (highlighted.current.has(cfi)) continue
      highlighted.current.add(cfi)
      rendition.annotations.highlight(
        cfi,
        {},
        (event: Event) => {
          const id = quoteIds.current.get(cfi)
          if (event.type !== 'click' || !id) return
          markHit.current = true
          const mark = event.currentTarget
          const rect: Box | null = mark instanceof Element ? mark.getBoundingClientRect() : null
          if (rect) callbacks.current.onQuoteOpen(id, rect)
        },
        HIGHLIGHT_CLASS,
      )
    }
  }, [rendition, quotes])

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
    else if (jump.percentage !== undefined) {
      const section = book.spine.get(sectionAt(jump.percentage, sectionCount(book)))
      if (section) void rendition.display(section.href)
    }
  }, [jump, rendition, book, locationsReady])

  return <div className="epub-stage" ref={host} />
}
