import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react'
import type { PDFDocumentProxy, RenderTask, TextLayer } from 'pdfjs-dist'
import { useCallback, useEffect, useRef, useState } from 'react'
import { parsePdfPosition } from '../lib/locator'
import { pdfjs } from '../lib/pdf'
import { softSpring } from '../styles/motion'
import { pageFromPercentage, pdfLocation } from './pdfProgress'
import { offsetChanged, pageOffset, scrollTopFor } from './pdfScroll'
import { hasTextSelection, isTypingTarget, shouldIgnoreTap } from './tapGuard'
import type { ReaderViewProps } from './types'

const MAX_PAGE_WIDTH = 920
const SWIPE_DISTANCE = 60

function usePdf(data: ArrayBuffer) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  useEffect(() => {
    let active = true
    const task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) })
    void task.promise.then((doc) => active && setPdf(doc))
    return () => {
      active = false
      void task.destroy()
    }
  }, [data])
  return pdf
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
}: ReaderViewProps) {
  const pdf = usePdf(data)
  const [stage, setStage] = useState<HTMLDivElement | null>(null)
  const width = Math.min(useWidth(stage) - 32, MAX_PAGE_WIDTH)
  const [initial] = useState(() => parsePdfPosition(initialLocator ?? ''))
  const [requestedPage, setRequestedPage] = useState(() => initial?.page ?? 1)
  const [direction, setDirection] = useState(1)
  const [handledJump, setHandledJump] = useState<number | null>(null)
  const [jumpOffset, setJumpOffset] = useState<{ seq: number; offset: number } | null>(null)
  const pendingOffset = useRef(initial?.offset ?? 0)
  const reportedOffset = useRef(initial?.offset ?? 0)
  const pageElement = useRef<HTMLElement | null>(null)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const dragControls = useDragControls()
  const total = pdf?.numPages ?? 0
  const page = total ? Math.min(Math.max(1, requestedPage), total) : requestedPage

  const go = useCallback(
    (next: number) => {
      if (!total) return
      const clamped = Math.min(total, Math.max(1, next))
      if (clamped === page) return
      pendingOffset.current = 0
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
    const next =
      target?.page ??
      (jump.percentage !== undefined ? pageFromPercentage(jump.percentage, total) : null)
    if (next !== null) {
      const clamped = Math.min(total, Math.max(1, next))
      setJumpOffset({ seq: jump.seq, offset: target?.offset ?? 0 })
      setDirection(clamped >= page ? 1 : -1)
      setRequestedPage(clamped)
    }
  }

  useEffect(() => {
    if (!jumpOffset) return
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return
      if (hasTextSelection()) return
      if (
        ['ArrowRight', 'PageDown'].includes(event.key) ||
        (event.key === ' ' && !event.shiftKey)
      ) {
        event.preventDefault()
        go(page + 1)
      } else if (
        ['ArrowLeft', 'PageUp'].includes(event.key) ||
        (event.key === ' ' && event.shiftKey)
      ) {
        event.preventDefault()
        go(page - 1)
      } else if (event.key === 'Home') go(1)
      else if (event.key === 'End') go(total)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, page, total])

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
            <PdfPage pdf={pdf} page={page} width={width} onRendered={onRendered} />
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
}: {
  pdf: PDFDocumentProxy
  page: number
  width: number
  onRendered: (element: HTMLElement) => void
}) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)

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
      textLayer.render().catch(() => undefined)
    })
    return () => {
      active = false
      task?.cancel()
      textLayer?.cancel()
    }
  }, [pdf, page, width, onRendered])

  return (
    <div ref={frame} className="pdf-frame">
      <canvas ref={canvas} className="pdf-canvas" aria-label={`Page ${page}`} />
      <div ref={text} className="textLayer" />
    </div>
  )
}
