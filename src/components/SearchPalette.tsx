import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Fragment, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { filterBooks } from '../lib/library'
import type { Book } from '../lib/types'
import { softSpring, spring } from '../styles/motion'
import { BookCover } from './BookCover'
import { Icon } from './Icon'

const MAX_RESULTS = 8

interface Props {
  open: boolean
  books: Book[]
  onClose: () => void
  onOpenBook: (book: Book) => void
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function Highlight({ text, query }: { text: string; query: string }) {
  const terms = query.split(/\s+/).filter(Boolean).map(escapeRegExp)
  if (terms.length === 0) return <>{text}</>
  const pattern = new RegExp(`(${terms.join('|')})`, 'gi')
  return (
    <>
      {text
        .split(pattern)
        .map((part, index) =>
          index % 2 === 1 ? (
            <mark key={index}>{part}</mark>
          ) : (
            <Fragment key={index}>{part}</Fragment>
          ),
        )}
    </>
  )
}

export function SearchPalette({ open, books, onClose, onOpenBook }: Props) {
  return createPortal(
    <AnimatePresence>
      {open && <Palette books={books} onClose={onClose} onOpenBook={onOpenBook} />}
    </AnimatePresence>,
    document.body,
  )
}

function Palette({ books, onClose, onOpenBook }: Omit<Props, 'open'>) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const reduceMotion = useReducedMotion()
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)

  const results = useMemo(() => filterBooks(books, query).slice(0, MAX_RESULTS), [books, query])
  const selected = Math.min(active, Math.max(results.length - 1, 0))

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${selected}"]`)
      ?.scrollIntoView?.({ block: 'nearest' })
  }, [selected])

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault()
      setActive((selected + 1) % results.length)
    } else if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault()
      setActive((selected - 1 + results.length) % results.length)
    } else if (event.key === 'Enter') {
      const book = results[selected]
      if (book) onOpenBook(book)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
  }

  const enter = reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }
  const hidden = reduceMotion
    ? { opacity: 0 }
    : { opacity: 0, scale: 0.94, y: -16, filter: 'blur(8px)' }

  return (
    <div className="palette-layer">
      <motion.div
        className="palette-backdrop"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="palette"
        initial={hidden}
        animate={enter}
        exit={hidden}
        transition={softSpring}
      >
        <div className="palette__field">
          <motion.span
            className="palette__icon"
            initial={reduceMotion ? false : { rotate: -90, scale: 0.6, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            transition={{ ...spring, delay: 0.05 }}
          >
            <Icon name="search" size={22} />
          </motion.span>
          <input
            autoFocus
            role="combobox"
            aria-label="Search books"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[selected] ? `${listId}-${selected}` : undefined}
            aria-autocomplete="list"
            placeholder="Search your library"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            spellCheck={false}
          />
          <kbd className="palette__kbd">esc</kbd>
        </div>

        <p className="palette__section">{query ? 'Results' : 'Recently read'}</p>

        {results.length === 0 ? (
          <motion.p
            className="palette__empty"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
          >
            Nothing matches “{query}”
          </motion.p>
        ) : (
          <ul ref={listRef} id={listId} role="listbox" aria-label="Books" className="palette__list">
            {results.map((book, index) => (
              <motion.li
                key={book.id}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={index === selected}
                className="palette__item"
                onMouseMove={() => index !== selected && setActive(index)}
                onClick={() => onOpenBook(book)}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...spring, delay: reduceMotion ? 0 : 0.03 * index }}
              >
                {index === selected && (
                  <motion.span
                    layoutId="palette-active"
                    className="palette__active"
                    transition={spring}
                  />
                )}
                <span className="palette__cover">
                  <BookCover book={book} layout={false} />
                </span>
                <span className="palette__text">
                  <span className="palette__title">
                    <Highlight text={book.title} query={query} />
                  </span>
                  {book.author && (
                    <span className="palette__author">
                      <Highlight text={book.author} query={query} />
                    </span>
                  )}
                </span>
                <span className="palette__meta">
                  {book.progress
                    ? `${Math.round(book.progress.percentage * 100)}%`
                    : book.format.toLowerCase()}
                </span>
                <span className="palette__enter" aria-hidden="true">
                  ↵
                </span>
              </motion.li>
            ))}
          </ul>
        )}

        <footer className="palette__footer" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navigate
          </span>
          <span>
            <kbd>↵</kbd> open
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
        </footer>
      </motion.div>
    </div>
  )
}
