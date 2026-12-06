import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { QuoteDetails } from '../components/quotes/QuoteDetails'
import { longDate } from '../lib/dates'
import { filterQuotes, quoteBooks, quoteLink } from '../lib/quotes'
import type { Quote } from '../lib/types'
import { useSession } from '../state/session'
import { press, spring } from '../styles/motion'

type Load = { state: 'loading' } | { state: 'ready'; quotes: Quote[] } | { state: 'error' }

export function QuotesPage() {
  const { client } = useSession()
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const book = params.get('book')

  useEffect(() => {
    let cancelled = false
    client
      .listQuotes()
      .then((quotes) => !cancelled && setLoad({ state: 'ready', quotes }))
      .catch(() => !cancelled && setLoad({ state: 'error' }))
    return () => {
      cancelled = true
    }
  }, [client])

  const quotes = useMemo(() => (load.state === 'ready' ? load.quotes : []), [load])
  const books = useMemo(() => quoteBooks(quotes), [quotes])
  const selectedBook = books.some((known) => known.key === book) ? book : null
  const visible = filterQuotes(quotes, { book: selectedBook, query })

  const update = useCallback((next: (quotes: Quote[]) => Quote[]) => {
    setLoad((current) =>
      current.state === 'ready' ? { state: 'ready', quotes: next(current.quotes) } : current,
    )
  }, [])
  const onChange = useCallback(
    (quote: Quote) =>
      update((list) => list.map((known) => (known.id === quote.id ? quote : known))),
    [update],
  )
  const onDelete = useCallback(
    (id: string) => update((list) => list.filter((known) => known.id !== id)),
    [update],
  )

  function selectBook(key: string) {
    setParams(key ? { book: key } : {}, { replace: true })
  }

  return (
    <div className="stats-page">
      <header className="topbar">
        <motion.div whileTap={press}>
          <Link to="/" className="icon-button" aria-label="Back to library">
            <Icon name="back" />
          </Link>
        </motion.div>
        <h1 className="stats-page__title">Quotes</h1>
      </header>

      <main className="stats-page__main quotes-page__main">
        {load.state === 'error' && (
          <p className="stats-page__error">Quotes could not be loaded. Try again in a moment.</p>
        )}

        {load.state === 'ready' && quotes.length === 0 && (
          <div className="empty">
            <h2 className="empty__title">No quotes yet</h2>
            <p>Select a passage while reading and tap “Save quote” to keep it here.</p>
          </div>
        )}

        {quotes.length > 0 && (
          <>
            <div className="quotes-filter">
              <label className="field quotes-filter__search">
                <span className="field__label">Search quotes</span>
                <input
                  className="field__input"
                  type="search"
                  value={query}
                  placeholder="Words, notes, books…"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <label className="field quotes-filter__book">
                <span className="field__label">Book</span>
                <select
                  className="field__input"
                  value={selectedBook ?? ''}
                  onChange={(event) => selectBook(event.target.value)}
                >
                  <option value="">All books</option>
                  {books.map((known) => (
                    <option key={known.key} value={known.key}>
                      {known.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {visible.length === 0 ? (
              <p className="stats-card__empty">No quotes match your search.</p>
            ) : (
              <ul className="quote-list" aria-label="Quotes">
                <AnimatePresence initial={false}>
                  {visible.map((quote) => (
                    <motion.li
                      key={quote.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
                      transition={spring}
                    >
                      <QuoteCard quote={quote} onChange={onChange} onDelete={onDelete} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function QuoteCard({
  quote,
  onChange,
  onDelete,
}: {
  quote: Quote
  onChange: (quote: Quote) => void
  onDelete: (id: string) => void
}) {
  const link = quoteLink(quote)
  const details = [quote.bookAuthor, quote.page !== null ? `Page ${quote.page}` : null]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className="quote quote-card">
      <QuoteDetails
        quote={quote}
        onChange={onChange}
        onDelete={onDelete}
        meta={
          <p className="quote__source">
            <strong>{quote.bookTitle}</strong>
            {details && <span>{details}</span>}
            <time dateTime={quote.createdAt}>{longDate(quote.createdAt)}</time>
          </p>
        }
        open={
          link ? (
            <Link to={link} className="button button--small">
              Open in book
            </Link>
          ) : (
            <span className="quote__gone">Book no longer available</span>
          )
        }
      />
    </article>
  )
}
