import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { BookCover } from '../components/BookCover'
import { BookSheet } from '../components/BookSheet'
import { Icon } from '../components/Icon'
import { ThemePicker } from '../components/ThemePicker'
import { ApiError } from '../lib/api'
import { describeLocation } from '../lib/locator'
import type { Book, BookPatch, Progress, Quote } from '../lib/types'
import type { Box } from '../reader/placement'
import { QuotePopover } from '../reader/QuotePopover'
import { QuoteSelectionAction } from '../reader/QuoteSelectionAction'
import { ReaderChrome } from '../reader/ReaderChrome'
import { hasPages, PERMILLE, positionLabel, seekTarget } from '../reader/scrubber'
import type { JumpTarget, ReaderLocation, ReaderSelection } from '../reader/types'
import { useAutoHide } from '../reader/useAutoHide'
import { useProgressSync } from '../state/progressSync'
import { useSession } from '../state/session'
import { useSettings } from '../state/settings'
import { useToasts } from '../state/toasts'
import { press, spring } from '../styles/motion'

const PdfView = lazy(() => import('../reader/PdfView').then((m) => ({ default: m.PdfView })))
const EpubView = lazy(() => import('../reader/EpubView').then((m) => ({ default: m.EpubView })))

const FINISH_AT = 0.99
const SELECTION_LINGER_MS = 250
const BURST = Array.from({ length: 10 }, (_, index) => (index / 10) * Math.PI * 2)

type Load =
  | { state: 'loading' }
  | { state: 'ready'; book: Book; data: ArrayBuffer; initial: string | null }
  | { state: 'error'; message: string }

function newer(a: Progress | null | undefined, b: Progress | null | undefined) {
  if (!a) return b ?? null
  if (!b) return a
  return a.updatedAt >= b.updatedAt ? a : b
}

export function ReaderPage() {
  const { id = '' } = useParams()
  const preview = (useLocation().state as { book?: Book } | null)?.book
  const { client } = useSession()
  const { notify } = useToasts()
  const { theme, setTheme, fontScale, setFontScale } = useSettings()
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [jump, setJump] = useState<JumpTarget | null>(null)
  const [location, setLocation] = useState<ReaderLocation | null>(null)
  const [viewReady, setViewReady] = useState(false)
  const lastLocator = useRef<string | null>(null)
  const jumpSeq = useRef(0)
  const jumpPending = useRef(false)
  const chrome = useAutoHide()
  const navigate = useNavigate()
  const settingsOpen = useRef(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const detailsOpenRef = useRef(false)
  const [finishDismissed, setFinishDismissed] = useState(false)
  const quotes = useBookQuotes(id)
  const [selection, setSelection] = useState<ReaderSelection | null>(null)
  const selectionTimer = useRef<number | undefined>(undefined)
  const [openQuote, setOpenQuote] = useState<{ id: string; rect: Box } | null>(null)
  const quoteOpenRef = useRef(false)
  const deepLinkQuote = useSearchParams()[0].get('quote')
  const deepLinkHandled = useRef(false)

  useEffect(() => {
    detailsOpenRef.current = detailsOpen
    quoteOpenRef.current = openQuote !== null
  }, [detailsOpen, openQuote])

  useEffect(() => () => window.clearTimeout(selectionTimer.current), [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        settingsOpen.current ||
        detailsOpenRef.current ||
        quoteOpenRef.current
      )
        return
      void navigate('/')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  const handleConflict = useCallback(
    (bookId: string, progress: Progress) => {
      if (bookId !== id) return
      lastLocator.current = progress.locator
      jumpSeq.current += 1
      setJump({ locator: progress.locator, percentage: progress.percentage, seq: jumpSeq.current })
      notify(`Synced from ${progress.device ?? 'another device'} – ${describeLocation(progress)}`)
    },
    [id, notify],
  )

  const sync = useProgressSync(client, handleConflict)
  const sharedLocations = useMemo(
    () => ({
      load: () => client.getLocations(id),
      save: (locations: string[]) => void client.putLocations(id, locations).catch(() => undefined),
    }),
    [client, id],
  )
  const [pendingAtOpen] = useState(() => sync.pending()[id])

  useEffect(() => {
    let cancelled = false
    Promise.all([client.getBook(id), client.fetchFile(id)])
      .then(([book, data]) => {
        if (cancelled) return
        const initial = newer(book.progress, pendingAtOpen)?.locator ?? null
        lastLocator.current = initial
        setLoad({ state: 'ready', book, data, initial })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoad({
          state: 'error',
          message:
            error instanceof ApiError && error.status === 404
              ? 'This book is no longer in your library.'
              : 'The book could not be loaded. Check your connection and try again.',
        })
      })
    return () => {
      cancelled = true
    }
  }, [client, id, pendingAtOpen])

  const onLocation = useCallback(
    (next: ReaderLocation) => {
      setLocation(next)
      if (next.locator === lastLocator.current) return
      lastLocator.current = next.locator
      const jumped = jumpPending.current
      jumpPending.current = false
      sync.report(id, {
        ...(jumped ? { jumped: true } : {}),
        locator: next.locator,
        percentage: Math.min(1, Math.max(0, next.percentage)),
        updatedAt: new Date().toISOString(),
        device: 'Web',
        ...(next.page !== undefined && next.totalPages !== undefined
          ? { page: next.page, totalPages: next.totalPages }
          : {}),
      })
    },
    [id, sync],
  )

  const onReady = useCallback(() => setViewReady(true), [])

  const { setPinned } = chrome
  const onSettingsToggle = useCallback(
    (open: boolean) => {
      settingsOpen.current = open
      setPinned(open)
    },
    [setPinned],
  )

  const goTo = useCallback((target: Omit<JumpTarget, 'seq'>) => {
    jumpPending.current = true
    jumpSeq.current += 1
    setJump({ ...target, seq: jumpSeq.current })
  }, [])

  useEffect(() => {
    if (!viewReady || !deepLinkQuote || deepLinkHandled.current || !quotes.loaded) return
    deepLinkHandled.current = true
    const target = quotes.list.find((quote) => quote.id === deepLinkQuote)
    if (target) goTo({ locator: target.anchor })
  }, [viewReady, deepLinkQuote, quotes, goTo])

  const onSelection = useCallback((next: ReaderSelection | null) => {
    window.clearTimeout(selectionTimer.current)
    if (next) setSelection(next)
    else selectionTimer.current = window.setTimeout(() => setSelection(null), SELECTION_LINGER_MS)
  }, [])

  const onQuoteOpen = useCallback((quoteId: string, rect: Box) => {
    setOpenQuote({ id: quoteId, rect })
  }, [])

  const closeQuote = useCallback(() => setOpenQuote(null), [])

  const { add: addQuote, replace: replaceQuote, remove: removeQuote } = quotes
  const saveQuote = useCallback(
    async (target: ReaderSelection) => {
      const page = target.page ?? location?.page
      const percentage = location ? Math.min(1, Math.max(0, location.percentage)) : undefined
      try {
        const created = await client.createQuote({
          bookId: id,
          text: target.text,
          anchor: target.anchor,
          ...(page !== undefined ? { page } : {}),
          ...(percentage !== undefined ? { percentage } : {}),
        })
        addQuote(created)
        target.clear()
        window.clearTimeout(selectionTimer.current)
        setSelection(null)
        notify('Quote saved')
      } catch (error) {
        notify(error instanceof ApiError ? error.message : 'Could not save the quote', 'error')
      }
    },
    [client, id, location, addQuote, notify],
  )

  const deleteQuote = useCallback(
    (quoteId: string) => {
      removeQuote(quoteId)
      setOpenQuote(null)
    },
    [removeQuote],
  )

  const saveBook = useCallback(
    async (target: Book, patch: BookPatch) => {
      try {
        const updated = await client.updateBook(target.id, patch)
        setLoad((current) => (current.state === 'ready' ? { ...current, book: updated } : current))
        if (patch.status === 'DONE')
          notify(`Marked as done — nice work finishing “${updated.title}”`)
      } catch (error) {
        notify(error instanceof ApiError ? error.message : 'Could not save changes', 'error')
      }
    },
    [client, notify],
  )

  const deleteBook = useCallback(
    async (target: Book) => {
      try {
        await client.deleteBook(target.id)
        notify(`Deleted “${target.title}”`)
        void navigate('/', { replace: true })
      } catch (error) {
        notify(error instanceof ApiError ? error.message : 'Could not delete the book', 'error')
      }
    },
    [client, navigate, notify],
  )

  const book = load.state === 'ready' ? load.book : preview
  const showFinish =
    load.state === 'ready' &&
    load.book.status !== 'DONE' &&
    !finishDismissed &&
    (location?.percentage ?? 0) >= FINISH_AT
  const activeQuote = openQuote ? quotes.list.find((quote) => quote.id === openQuote.id) : undefined
  const View = load.state === 'ready' && load.book.format === 'EPUB' ? EpubView : PdfView

  return (
    <div className="reader" data-reader-theme={theme}>
      {load.state === 'ready' && (
        <Suspense fallback={null}>
          <View
            data={load.data}
            initialLocator={load.initial}
            locations={sharedLocations}
            jump={jump}
            theme={theme}
            fontScale={fontScale}
            onLocation={onLocation}
            onReady={onReady}
            onTapCenter={chrome.toggle}
            quotes={quotes.list}
            onSelection={onSelection}
            onQuoteOpen={onQuoteOpen}
          />
        </Suspense>
      )}

      <AnimatePresence>
        {!viewReady && load.state !== 'error' && (
          <motion.div
            className="reader__loading"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            {book && <BookCover book={book} size="hero" />}
            <p className="reader__loading-text">Opening…</p>
          </motion.div>
        )}
      </AnimatePresence>

      {load.state === 'error' && (
        <div className="empty reader__error">
          <h2 className="empty__title">Can't open this book</h2>
          <p>{load.message}</p>
          <Link to="/" className="button">
            Back to library
          </Link>
        </div>
      )}

      {book && (
        <ReaderChrome
          visible={chrome.visible || load.state !== 'ready'}
          title={book.title}
          author={book.author}
          actions={
            <>
              <motion.div whileTap={press}>
                <Link
                  to={`/quotes?${new URLSearchParams({ book: id }).toString()}`}
                  className="icon-button"
                  aria-label="Quotes from this book"
                  title="Quotes from this book"
                >
                  <Icon name="quote" />
                </Link>
              </motion.div>
              <motion.button
                type="button"
                className="icon-button"
                aria-label="Book details"
                onClick={() => setDetailsOpen(true)}
                whileTap={press}
              >
                <Icon name="info" />
              </motion.button>
              <ReaderActions
                isEpub={book.format === 'EPUB'}
                theme={theme}
                onTheme={setTheme}
                fontScale={fontScale}
                onFontScale={setFontScale}
                onPin={onSettingsToggle}
              />
            </>
          }
          scrubber={<Scrubber location={location} onSeek={goTo} />}
        />
      )}

      <AnimatePresence>
        {showFinish && load.state === 'ready' && (
          <FinishPrompt
            title={load.book.title}
            onDone={() => void saveBook(load.book, { status: 'DONE' })}
            onDismiss={() => setFinishDismissed(true)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selection && !openQuote && (
          <QuoteSelectionAction key="selection" selection={selection} onSave={saveQuote} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openQuote && activeQuote && (
          <QuotePopover
            key={openQuote.id}
            quote={activeQuote}
            anchor={openQuote.rect}
            onChange={replaceQuote}
            onDelete={deleteQuote}
            onClose={closeQuote}
          />
        )}
      </AnimatePresence>

      <BookSheet
        book={detailsOpen && load.state === 'ready' ? load.book : null}
        onClose={() => setDetailsOpen(false)}
        onSave={saveBook}
        onDelete={deleteBook}
        inReader
      />
    </div>
  )
}

function useBookQuotes(bookId: string) {
  const { client } = useSession()
  const [state, setState] = useState<{ list: Quote[]; loaded: boolean }>({
    list: [],
    loaded: false,
  })

  useEffect(() => {
    let cancelled = false
    client
      .listQuotes(bookId)
      .then((list) => !cancelled && setState({ list, loaded: true }))
      .catch(() => !cancelled && setState((current) => ({ ...current, loaded: true })))
    return () => {
      cancelled = true
    }
  }, [client, bookId])

  const add = useCallback(
    (quote: Quote) => setState((current) => ({ ...current, list: [quote, ...current.list] })),
    [],
  )
  const replace = useCallback(
    (quote: Quote) =>
      setState((current) => ({
        ...current,
        list: current.list.map((known) => (known.id === quote.id ? quote : known)),
      })),
    [],
  )
  const remove = useCallback(
    (id: string) =>
      setState((current) => ({
        ...current,
        list: current.list.filter((known) => known.id !== id),
      })),
    [],
  )

  return useMemo(() => ({ ...state, add, replace, remove }), [state, add, replace, remove])
}

function FinishPrompt({
  title,
  onDone,
  onDismiss,
}: {
  title: string
  onDone: () => void
  onDismiss: () => void
}) {
  const [celebrating, setCelebrating] = useState(false)
  return (
    <motion.div
      className="finish-prompt"
      role="status"
      aria-label="Finished?"
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.2 } }}
      transition={spring}
    >
      <div className="finish-prompt__burst" aria-hidden="true">
        {celebrating &&
          BURST.map((angle, index) => (
            <motion.span
              key={angle}
              className="finish-prompt__spark"
              initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
              animate={{
                x: Math.cos(angle) * 46,
                y: Math.sin(angle) * 46,
                scale: 1,
                opacity: 0,
              }}
              transition={{ duration: 0.7, ease: 'easeOut', delay: index * 0.01 }}
            />
          ))}
      </div>
      <div className="finish-prompt__text">
        <strong>Finished?</strong>
        <span>You reached the end of “{title}”.</span>
      </div>
      <div className="finish-prompt__actions">
        <button type="button" className="link-button" onClick={onDismiss}>
          Not yet
        </button>
        <motion.button
          type="button"
          className="button button--success"
          whileTap={press}
          transition={spring}
          disabled={celebrating}
          onClick={() => {
            setCelebrating(true)
            window.setTimeout(onDone, 450)
          }}
        >
          <Icon name="check" size={16} /> Mark as done
        </motion.button>
      </div>
    </motion.div>
  )
}

interface ActionsProps {
  isEpub: boolean
  theme: Parameters<typeof ThemePicker>[0]['value']
  onTheme: (theme: ActionsProps['theme']) => void
  fontScale: number
  onFontScale: (scale: number) => void
  onPin: (pinned: boolean) => void
}

function ReaderActions({ isEpub, theme, onTheme, fontScale, onFontScale, onPin }: ActionsProps) {
  const [open, setOpen] = useState(false)

  useEffect(() => onPin(open), [open, onPin])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="menu">
      <motion.button
        type="button"
        className="icon-button"
        aria-label="Reading settings"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        whileTap={press}
      >
        <Icon name="text" />
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="menu__panel"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
          >
            <ThemePicker id="reader-theme" value={theme} onChange={onTheme} />
            {isEpub && (
              <div className="stepper" aria-label="Text size">
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Smaller text"
                  onClick={() => onFontScale(fontScale - 0.1)}
                >
                  <Icon name="minus" size={18} />
                </button>
                <span>{Math.round(fontScale * 100)}%</span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Larger text"
                  onClick={() => onFontScale(fontScale + 0.1)}
                >
                  <Icon name="plus" size={18} />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Scrubber({
  location,
  onSeek,
}: {
  location: ReaderLocation | null
  onSeek: (target: Omit<JumpTarget, 'seq'>) => void
}) {
  const [dragValue, setDragValue] = useState<number | null>(null)
  if (!location) return <div className="scrubber scrubber--idle" />

  const paged = hasPages(location)
  const min = paged ? 1 : 0
  const max = paged ? (location.totalPages ?? 1) : PERMILLE
  const value =
    dragValue ?? (paged ? (location.page ?? 1) : Math.round(location.percentage * PERMILLE))
  const label = positionLabel(
    dragValue === null
      ? location
      : paged
        ? { ...location, page: dragValue, percentage: dragValue / max }
        : { ...location, percentage: dragValue / PERMILLE },
  )

  function commit(raw: number) {
    setDragValue(null)
    if (location) onSeek(seekTarget(location, raw))
  }

  return (
    <div className="scrubber">
      <input
        type="range"
        aria-label="Position in book"
        min={min}
        max={max}
        value={value}
        style={
          {
            '--fill': `${((value - min) / Math.max(1, max - min)) * 100}%`,
          } as React.CSSProperties
        }
        onChange={(e) => setDragValue(Number(e.target.value))}
        onPointerUp={(e) => commit(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => commit(Number((e.target as HTMLInputElement).value))}
      />
      <span className="scrubber__label">{label}</span>
    </div>
  )
}
