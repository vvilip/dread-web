import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CountUp } from '../components/CountUp'
import { Heatmap } from '../components/Heatmap'
import { Icon } from '../components/Icon'
import {
  averageSpeed,
  formatDuration,
  rangeFor,
  sortStatsBooks,
  type RangePreset,
} from '../lib/stats'
import type { BookStatus, Stats } from '../lib/types'
import { useSession } from '../state/session'
import { press, spring } from '../styles/motion'

const RANGES: { value: RangePreset; label: string }[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All time' },
]

const STATUS_LABEL: Record<BookStatus, string> = {
  PLANNED: 'Planned',
  READING: 'Reading',
  DONE: 'Done',
}

type Load<T> = { state: 'loading' } | { state: 'ready'; data: T } | { state: 'error' }

function useStats(preset: RangePreset): Load<Stats> {
  const { client } = useSession()
  const [load, setLoad] = useState<Load<Stats>>({ state: 'loading' })
  useEffect(() => {
    let cancelled = false
    client
      .getStats(rangeFor(preset))
      .then((data) => !cancelled && setLoad({ state: 'ready', data }))
      .catch(() => !cancelled && setLoad({ state: 'error' }))
    return () => {
      cancelled = true
    }
  }, [client, preset])
  return load
}

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
}
const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: spring },
}

export function StatsPage() {
  const [preset, setPreset] = useState<RangePreset>('12m')
  const [sort, setSort] = useState<'pages' | 'speed'>('pages')
  const summary = useStats(preset)
  const year = useStats('12m')
  const stats = summary.state === 'ready' ? summary.data : null
  const books = useMemo(() => (stats ? sortStatsBooks(stats.books, sort) : []), [stats, sort])
  const speed = stats ? averageSpeed(stats.pagesRead, stats.secondsRead) : null

  return (
    <div className="stats-page">
      <header className="topbar">
        <motion.div whileTap={press}>
          <Link to="/" className="icon-button" aria-label="Back to library">
            <Icon name="back" />
          </Link>
        </motion.div>
        <h1 className="stats-page__title">Reading stats</h1>
      </header>

      <main className="stats-page__main">
        <section className="stats-card stats-card--wide" aria-label="Activity">
          <div className="stats-card__head">
            <h2>Pages read</h2>
            {year.state === 'ready' && (
              <p className="stats-card__sub">
                <CountUp value={year.data.pagesRead} /> pages in the last year
              </p>
            )}
          </div>
          {year.state === 'ready' ? (
            <Heatmap days={year.data.days} />
          ) : (
            <div className="heatmap heatmap--loading" aria-hidden="true" />
          )}
        </section>

        <div className="segmented stats-page__ranges" role="radiogroup" aria-label="Range">
          {RANGES.map((range) => (
            <button
              key={range.value}
              type="button"
              role="radio"
              aria-checked={preset === range.value}
              className="segmented__option"
              onClick={() => setPreset(range.value)}
            >
              {preset === range.value && (
                <motion.span
                  layoutId="stats-range"
                  className="segmented__thumb"
                  transition={spring}
                />
              )}
              <span className="segmented__label">{range.label}</span>
            </button>
          ))}
        </div>

        {summary.state === 'error' && (
          <p className="stats-page__error">Stats could not be loaded. Try again in a moment.</p>
        )}

        <AnimatePresence mode="wait">
          {stats && (
            <motion.div
              key={`${stats.from}-${stats.to}`}
              className="stats-page__content"
              variants={container}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <motion.section className="stats-grid" aria-label="Summary" variants={container}>
                <Metric label="Pages read" value={<CountUp value={stats.pagesRead} />} />
                <Metric label="Books finished" value={<CountUp value={stats.booksFinished} />} />
                <Metric label="Reading time" value={formatDuration(stats.secondsRead)} />
                <Metric
                  label="Pages per hour"
                  value={speed === null ? '–' : <CountUp value={speed} />}
                />
              </motion.section>

              <motion.section className="stats-shelves" aria-label="Shelves" variants={item}>
                {(['READING', 'PLANNED', 'DONE'] as const).map((status) => (
                  <div
                    key={status}
                    className={`stats-shelves__item stats-shelves__item--${status.toLowerCase()}`}
                  >
                    <span className="stats-shelves__count">
                      {stats.totals[status.toLowerCase() as 'reading' | 'planned' | 'done']}
                    </span>
                    <span className="stats-shelves__label">{STATUS_LABEL[status]}</span>
                  </div>
                ))}
              </motion.section>

              <motion.section className="stats-card" aria-label="Books" variants={item}>
                <div className="stats-card__head">
                  <h2>Books</h2>
                  <div className="stats-sort">
                    <button
                      type="button"
                      className="link-button"
                      aria-pressed={sort === 'pages'}
                      onClick={() => setSort('pages')}
                    >
                      Sort by pages
                    </button>
                    <button
                      type="button"
                      className="link-button"
                      aria-pressed={sort === 'speed'}
                      onClick={() => setSort('speed')}
                    >
                      Sort by speed
                    </button>
                  </div>
                </div>
                {books.length === 0 ? (
                  <p className="stats-card__empty">No reading in this period yet.</p>
                ) : (
                  <ul className="stats-books" aria-label="Books read">
                    <AnimatePresence initial={false}>
                      {books.map((book) => (
                        <motion.li
                          key={book.bookId}
                          layout
                          className="stats-books__row"
                          transition={spring}
                        >
                          <span className="stats-books__title">
                            <strong>{book.title}</strong>
                            {book.author && <small>{book.author}</small>}
                          </span>
                          <span className="stats-books__num">{book.pages} pages</span>
                          <span className="stats-books__num">{formatDuration(book.seconds)}</span>
                          <span className="stats-books__speed">
                            {book.pagesPerHour === null
                              ? '–'
                              : `${Math.round(book.pagesPerHour)} pages/h`}
                          </span>
                          <span
                            className={`status-badge status-badge--${book.status.toLowerCase()}`}
                          >
                            {STATUS_LABEL[book.status]}
                          </span>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                )}
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <motion.div className="metric" variants={item}>
      <span className="metric__value">{value}</span>
      <span className="metric__label">{label}</span>
    </motion.div>
  )
}
