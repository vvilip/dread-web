import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react'
import type { PDFDocumentProxy, RenderTask, TextLayer } from 'pdfjs-dist'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { parsePdfPosition } from '../lib/locator'
import type { Quote } from '../lib/types'
import { pdfjs } from '../lib/pdf'
import { softSpring } from '../styles/motion'
import { pageFromPercentage, pdfLocation } from './pdfProgress'
import { formatPdfAnchor, parsePdfAnchor, type PdfAnchor } from './pdfAnchor'
import { arrowScroll, readerKey } from './keys'
import { offsetChanged, pageOffset, scrollTopFor } from './pdfScroll'
import { createSelectionGuard, type SelectionGuard } from './selectionGuard'
import { selectionSpan, spanRects, spanText } from './pdfTextRange'
import type { Box } from './placement'
import { hasTextSelection, isTypingTarget, shouldIgnoreTap } from './tapGuard'
import { usePdf } from './usePdf'
import type { ReaderSelection, ReaderViewProps } from './types'

const MAX_PAGE_WIDTH = 920
const SWIPE_DISTANCE = 60
const FOCUS_FROM_TOP = 0.3

interface PageHighlight extends PdfAnchor {
  id: string
}

interface HighlightBoxes {
  id: string
  boxes: { top: number; left: number; width: number; height: number }[]
}

interface Focus extends PdfAnchor {
  seq: number
}

function useWidth(element: HTMLElement | null) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.floor(entry.contentRect.width))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])
  return width
}

function pageHighlights(quotes: Quote[], page: number): PageHighlight[] {
  return quotes.flatMap((quote) => {
    const anchor = parsePdfAnchor(quote.anchor)
    return anchor?.page === page ? [{ id: quote.id, ...anchor }] : []
  })
}

function boxOf(rect: DOMRect | Box): Box {
  return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }
}

function useSelectionReport(
  page: number,
  layer: () => Element | null | undefined,
  onSelection: (selection: ReaderSelection | null) => void,
) {
  useEffect(() => {
    let reported = false
    const onChange = () => {
      const selection = document.getSelection()
      const textLayer = layer()
      const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null
      const span = textLayer && range ? selectionSpan(textLayer, range) : null
      if (!textLayer || !range || !span) {
        if (reported) onSelection(null)
        reported = false
        return
      }
      reported = true
      onSelection({
        text: spanText(textLayer, span.start, span.end).replace(/[^\S\n]+/g, ' '),
        anchor: formatPdfAnchor({ page, ...span }),
        page,
        rect: boxOf(range.getBoundingClientRect()),
        clear: () => selection?.removeAllRanges(),
      })
    }
    document.addEventListener('selectionchange', onChange)
    return () => {
      document.removeEventListener('selectionchange', onChange)
      if (reported) onSelection(null)
    }
  }, [page, layer, onSelection])
}

function metricsOf(stage: HTMLElement, element: HTMLElement) {
  const pageTop =
    element.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop
  return { pageTop, pageHeight: element.getBoundingClientRect().height }
}

export function PdfView({
  data,
  initialLocator,
  jump,
  onLocation,
  onReady,
  onTapCenter,
  quotes,
  onSelection,
  onQuoteOpen,
}: ReaderViewProps) {
  const pdf = usePdf(data)
  const [stage, setStage] = useState<HTMLDivElement | null>(null)
  const width = Math.min(useWidth(stage) - 32, MAX_PAGE_WIDTH)
  const [initial] = useState(() => parsePdfPosition(initialLocator ?? ''))
  const [requestedPage, setRequestedPage] = useState(() => initial?.page ?? 1)
  const [direction, setDirection] = useState(1)
  const [handledJump, setHandledJump] = useState<number | null>(null)
  const [jumpOffset, setJumpOffset] = useState<{
    seq: number
    offset: number
    anchored: boolean
  } | null>(null)
  const appliedFocus = useRef<number | null>(null)
  const [focus, setFocus] = useState<Focus | null>(null)
  const pendingOffset = useRef(initial?.offset ?? 0)
  const reportedOffset = useRef(initial?.offset ?? 0)
  const pageElement = useRef<HTMLElement | null>(null)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const dragControls = useDragControls()
  const total = pdf?.numPages ?? 0
  const page = total ? Math.min(Math.max(1, requestedPage), total) : requestedPage

  const go = useCallback(
    (next: number, offset = 0) => {
      if (!total) return
      const clamped = Math.min(total, Math.max(1, next))
      if (clamped === page) return
      pendingOffset.current = offset
      setDirection(clamped >= page ? 1 : -1)
      setRequestedPage(clamped)
    },
    [total, page],
  )

  const restoreOffset = useCallback(() => {
    const element = pageElement.current
    if (!stage || !element) return
    stage.scrollTo({
      top: scrollTopFor({ offset: pendingOffset.current, ...metricsOf(stage, element) }),
    })
  }, [stage])

  if (jump && total && jump.seq !== handledJump) {
    setHandledJump(jump.seq)
    const target = jump.locator ? parsePdfPosition(jump.locator) : null
    const anchor = jump.locator ? parsePdfAnchor(jump.locator) : null
    const next =
      anchor?.page ??
      target?.page ??
      (jump.percentage !== undefined ? pageFromPercentage(jump.percentage, total) : null)
    setFocus(anchor ? { ...anchor, seq: jump.seq } : null)
    if (next !== null) {
      const clamped = Math.min(total, Math.max(1, next))
      setJumpOffset({ seq: jump.seq, offset: target?.offset ?? 0, anchored: anchor !== null })
      setDirection(clamped >= page ? 1 : -1)
      setRequestedPage(clamped)
    }
  }

  useEffect(() => {
    if (!jumpOffset || (jumpOffset.anchored && appliedFocus.current === jumpOffset.seq)) return
    pendingOffset.current = jumpOffset.offset
    restoreOffset()
  }, [jumpOffset, restoreOffset])

  useEffect(() => {
    if (!total) return
    reportedOffset.current = pendingOffset.current
    onLocation(pdfLocation(page, total, pendingOffset.current))
  }, [page, total, onLocation, jumpOffset])

  useEffect(() => {
    if (!stage || !total) return
    const onScroll = () => {
      const element = pageElement.current
      if (!element) return
      const offset = pageOffset({ scrollTop: stage.scrollTop, ...metricsOf(stage, element) })
      pendingOffset.current = offset
      if (!offsetChanged(reportedOffset.current, offset)) return
      reportedOffset.current = offset
      onLocation(pdfLocation(page, total, offset))
    }
    stage.addEventListener('scroll', onScroll, { passive: true })
    return () => stage.removeEventListener('scroll', onScroll)
  }, [stage, page, total, onLocation])

  const currentLayer = useCallback(() => pageElement.current?.querySelector('.textLayer'), [])
  useSelectionReport(page, currentLayer, onSelection)

  const highlights = useMemo(() => pageHighlights(quotes, page), [quotes, page])

  const focusAt = useCallback(
    (top: number, frame: HTMLElement, seq: number) => {
      if (!stage || !total) return
      const { pageHeight } = metricsOf(stage, frame)
      if (pageHeight <= 0) return
      appliedFocus.current = seq
      pendingOffset.current = Math.max(0, (top - stage.clientHeight * FOCUS_FROM_TOP) / pageHeight)
      pageElement.current = frame
      restoreOffset()
    },
    [stage, total, restoreOffset],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return
      if (hasTextSelection()) return
      const action = readerKey(event)
      if (!action) return
      event.preventDefault()
      if (action === 'next') go(page + 1)
      else if (action === 'prev') go(page - 1)
      else if (action === 'first') go(1)
      else if (action === 'last') go(total)
      else if (stage) scrollByArrow(stage, action === 'down' ? 1 : -1, event.repeat)
    }
    function scrollByArrow(element: HTMLElement, direction: 1 | -1, repeat: boolean) {
      const step = arrowScroll({
        scrollTop: element.scrollTop,
        clientHeight: element.clientHeight,
        scrollHeight: element.scrollHeight,
        direction,
      })
      if ('top' in step) element.scrollTo({ top: step.top, behavior: 'smooth' })
      else if (!repeat) go(page + step.page, step.page === 1 ? 0 : 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, page, total, stage])

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    pointerStart.current = { x: event.clientX, y: event.clientY }
  }

  function onTap(event: React.MouseEvent<HTMLDivElement>) {
    const start = pointerStart.current
    pointerStart.current = null
    const moved = start ? Math.hypot(event.clientX - start.x, event.clientY - start.y) : 0
    const selectedText = window.getSelection()?.toString() ?? ''
    if (shouldIgnoreTap({ selectedText, moved })) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    if (x < 0.3) go(page - 1)
    else if (x > 0.7) go(page + 1)
    else onTapCenter()
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -SWIPE_DISTANCE) go(page + 1)
    else if (info.offset.x > SWIPE_DISTANCE) go(page - 1)
  }

  const onRendered = useCallback(
    (element: HTMLElement) => {
      pageElement.current = element
      restoreOffset()
      onReady()
    },
    [restoreOffset, onReady],
  )

  return (
    <div className="pdf-stage" ref={setStage} onPointerDown={onPointerDown} onClick={onTap}>
      {pdf && width > 0 && (
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={page}
            className="pdf-page"
            custom={direction}
            variants={{
              enter: (dir: number) => ({ x: dir * 48, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (dir: number) => ({ x: dir * -48, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={softSpring}
            drag="x"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onPointerDown={(event) => {
              if (event.pointerType !== 'mouse') dragControls.start(event)
            }}
            onDragEnd={onDragEnd}
          >
            <PdfPage
              pdf={pdf}
              page={page}
              width={width}
              onRendered={onRendered}
              highlights={highlights}
              focus={focus?.page === page ? focus : null}
              onFocus={focusAt}
              onQuoteOpen={onQuoteOpen}
            />
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  )
}

function PdfPage({
  pdf,
  page,
  width,
  onRendered,
  highlights,
  focus,
  onFocus,
  onQuoteOpen,
}: {
  pdf: PDFDocumentProxy
  page: number
  width: number
  onRendered: (element: HTMLElement) => void
  highlights: PageHighlight[]
  focus: Focus | null
  onFocus: (top: number, frame: HTMLElement, seq: number) => void
  onQuoteOpen: (id: string, rect: Box) => void
}) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const selectionGuard = useRef<SelectionGuard | null>(null)
  const [layerVersion, setLayerVersion] = useState(0)
  const [boxes, setBoxes] = useState<HighlightBoxes[]>([])
  const focused = useRef<number | null>(null)

  const measure = useCallback(() => {
    const container = frame.current
    const layer = text.current
    if (!container || !layer || layerVersion === 0) return
    const origin = container.getBoundingClientRect()
    const relative = (rect: DOMRect) => ({
      top: rect.top - origin.top,
      left: rect.left - origin.left,
      width: rect.width,
      height: rect.height,
    })
    setBoxes(
      highlights.map(({ id, start, end }) => ({
        id,
        boxes: spanRects(layer, start, end).map(relative),
      })),
    )
    if (focus && focused.current !== focus.seq) {
      const [first] = spanRects(layer, focus.start, focus.end)
      if (first) {
        focused.current = focus.seq
        onFocus(first.top - origin.top, container, focus.seq)
      }
    }
  }, [highlights, focus, onFocus, layerVersion])

  useLayoutEffect(measure, [measure])

  useEffect(() => {
    const container = frame.current
    if (!container) return
    const observer = new ResizeObserver(() => measure())
    observer.observe(container)
    return () => observer.disconnect()
  }, [measure])

  function openHighlight(event: React.MouseEvent<HTMLDivElement>) {
    if (hasTextSelection() || !frame.current) return
    const origin = frame.current.getBoundingClientRect()
    const x = event.clientX - origin.left
    const y = event.clientY - origin.top
    const hit = boxes.find((quote) =>
      quote.boxes.some(
        (box) =>
          x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height,
      ),
    )
    if (!hit) return
    event.stopPropagation()
    const top = Math.min(...hit.boxes.map((box) => box.top)) + origin.top
    const bottom = Math.max(...hit.boxes.map((box) => box.top + box.height)) + origin.top
    const left = Math.min(...hit.boxes.map((box) => box.left)) + origin.left
    const right = Math.max(...hit.boxes.map((box) => box.left + box.width)) + origin.left
    onQuoteOpen(hit.id, { top, bottom, left, right })
  }

  useEffect(() => {
    const layer = text.current
    if (!layer) return
    const guard = createSelectionGuard(layer)
    selectionGuard.current = guard
    return () => {
      guard.dispose()
      selectionGuard.current = null
    }
  }, [])

  useEffect(() => {
    let task: RenderTask | null = null
    let textLayer: TextLayer | null = null
    let active = true
    void pdf.getPage(page).then((pdfPage) => {
      const target = canvas.current
      const container = frame.current
      const layer = text.current
      if (!active || !target || !container || !layer) return
      const base = pdfPage.getViewport({ scale: 1 })
      const viewport = pdfPage.getViewport({ scale: width / base.width })
      const ratio = window.devicePixelRatio || 1
      target.width = Math.floor(viewport.width * ratio)
      target.height = Math.floor(viewport.height * ratio)
      target.style.width = `${Math.floor(viewport.width)}px`
      target.style.height = `${Math.floor(viewport.height)}px`
      container.style.setProperty('--total-scale-factor', String(viewport.scale))
      task = pdfPage.render({
        canvas: target,
        viewport,
        transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
      })
      task.promise.then(() => active && onRendered(container)).catch(() => undefined)
      layer.replaceChildren()
      textLayer = new pdfjs.TextLayer({
        textContentSource: pdfPage.streamTextContent(),
        container: layer,
        viewport,
      })
      textLayer
        .render()
        .then(() => {
          if (!active) return
          selectionGuard.current?.refresh()
          setLayerVersion((version) => version + 1)
        })
        .catch(() => undefined)
    })
    return () => {
      active = false
      task?.cancel()
      textLayer?.cancel()
    }
  }, [pdf, page, width, onRendered])

  return (
    <div ref={frame} className="pdf-frame" onClickCapture={openHighlight}>
      <canvas ref={canvas} className="pdf-canvas" aria-label={`Page ${page}`} />
      <div className="pdf-highlights" aria-hidden="true">
        {boxes.flatMap((quote) =>
          quote.boxes.map((box, index) => (
            <span key={`${quote.id}-${index}`} className="pdf-highlight" style={box} />
          )),
        )}
      </div>
      <div ref={text} className="textLayer" />
    </div>
  )
}
