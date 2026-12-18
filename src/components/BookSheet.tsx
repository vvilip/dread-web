import { AnimatePresence, motion } from 'motion/react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { longDate, relativeDay } from '../lib/dates'
import { progressSummary } from '../lib/library'
import { returnMessage } from '../lib/loans'
import type { Book, BookPatch, BookStatus, Loan } from '../lib/types'
import { press, quick, spring } from '../styles/motion'
import { BookCover } from './BookCover'
import { ConfirmAction } from './ConfirmAction'
import { Icon } from './Icon'
import { ProgressBar } from './ProgressBar'
import { Sheet } from './Sheet'

interface Props {
  book: Book | null
  onClose: () => void
  onSave: (book: Book, patch: BookPatch) => Promise<void>
  onDelete: (book: Book) => Promise<void>
  inReader?: boolean
  returnLoan?: Loan | null
  onReturn?: (loan: Loan) => Promise<void>
}

const STATUSES: { value: BookStatus; label: string }[] = [
  { value: 'PLANNED', label: 'Planned' },
  { value: 'READING', label: 'Reading' },
  { value: 'DONE', label: 'Done' },
]

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function BookSheet({
  book,
  onClose,
  onSave,
  onDelete,
  inReader = false,
  returnLoan = null,
  onReturn,
}: Props) {
  return (
    <Sheet open={book !== null} onClose={onClose} label={book?.title ?? 'Book'}>
      {book && (
        <BookDetails
          key={book.id}
          book={book}
          onSave={onSave}
          onDelete={onDelete}
          inReader={inReader}
          returnLoan={returnLoan}
          onReturn={onReturn}
        />
      )}
    </Sheet>
  )
}

type DetailProps = Omit<Props, 'book' | 'onClose'> & { book: Book }

function BookDetails(props: DetailProps) {
  const [editing, setEditing] = useState(false)
  return (
    <AnimatePresence mode="wait" initial={false}>
      {editing ? (
        <motion.div
          key="edit"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
          transition={quick}
        >
          <button
            type="button"
            className="link-button details__back"
            onClick={() => setEditing(false)}
          >
            <Icon name="back" size={16} /> Details
          </button>
          <BookForm
            {...props}
            onSave={async (book, patch) => {
              await props.onSave(book, patch)
              setEditing(false)
            }}
          />
        </motion.div>
      ) : (
        <motion.div
          key="info"
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={quick}
        >
          <BookInfo
            book={props.book}
            inReader={props.inReader ?? false}
            returnLoan={props.returnLoan ?? null}
            onReturn={props.onReturn}
            onEdit={() => setEditing(true)}
            onPatch={(patch) => props.onSave(props.book, patch)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface InfoProps {
  book: Book
  inReader: boolean
  returnLoan: Loan | null
  onReturn?: (loan: Loan) => Promise<void>
  onEdit: () => void
  onPatch: (patch: BookPatch) => Promise<void>
}

const STARS = [1, 2, 3, 4, 5]

function RatingPicker({ book, onPatch }: Pick<InfoProps, 'book' | 'onPatch'>) {
  const [pending, setPending] = useState<number | null>(null)
  const rating = pending ?? book.rating ?? 0

  async function rate(stars: number) {
    const next = stars === rating ? 0 : stars
    setPending(next)
    try {
      await onPatch({ rating: next })
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="rating" role="radiogroup" aria-label="Rating">
      {STARS.map((stars) => (
        <motion.button
          key={stars}
          type="button"
          role="radio"
          aria-checked={rating === stars}
          aria-label={stars === 1 ? '1 star' : `${stars} stars`}
          className={`rating__star${stars <= rating ? ' rating__star--on' : ''}`}
          whileTap={press}
          transition={spring}
          onClick={() => void rate(stars)}
        >
          <Icon name="star" size={22} />
        </motion.button>
      ))}
    </div>
  )
}

function PrivateSwitch({ book, onPatch }: Pick<InfoProps, 'book' | 'onPatch'>) {
  const [pending, setPending] = useState<boolean | null>(null)
  const hidden = pending ?? book.private

  async function toggle() {
    setPending(!hidden)
    try {
      await onPatch({ private: !hidden })
    } finally {
      setPending(null)
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={hidden}
      className="privacy"
      onClick={() => void toggle()}
    >
      <Icon name="lock" size={16} />
      <span className="privacy__text">
        <span className="privacy__label">Private</span>
        <span className="privacy__hint">Friends can’t see or borrow it</span>
      </span>
      <span className="privacy__track" aria-hidden="true">
        <span className="privacy__thumb" />
      </span>
    </button>
  )
}

function BookInfo({ book, inReader, returnLoan, onReturn, onEdit, onPatch }: InfoProps) {
  const progress = book.progress
  const [pending, setPending] = useState<BookStatus | null>(null)
  const status = pending ?? book.status
  const done = book.status === 'DONE'

  async function change(next: BookStatus) {
    if (next === book.status) return
    setPending(next)
    try {
      await onPatch({ status: next })
    } finally {
      setPending(null)
    }
  }

  const facts: [string, string][] = [
    ['Progress', progressSummary(book)],
    ...(done && book.finishedAt
      ? [['Finished', longDate(book.finishedAt)] as [string, string]]
      : []),
    ...(progress
      ? [
          [
            'Last read',
            `${relativeDay(progress.updatedAt)}${progress.device ? ` on ${progress.device}` : ''}`,
          ] as [string, string],
        ]
      : []),
    ['Format', book.format],
    ['Size', formatBytes(book.sizeBytes)],
    ['Added', longDate(book.createdAt)],
  ]

  return (
    <div className="details">
      <div className="details__head">
        <motion.div
          className="details__cover"
          initial={{ rotate: -4, y: 8, opacity: 0 }}
          animate={{ rotate: 0, y: 0, opacity: 1 }}
          transition={spring}
        >
          <BookCover book={book} layout={false} />
          <AnimatePresence>
            {done && (
              <motion.span
                className="details__badge"
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                aria-hidden="true"
              >
                <Icon name="check" size={16} />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
        <div className="details__titles">
          <h2 className="details__title">{book.title}</h2>
          {book.author && <p className="details__author">{book.author}</p>}
          {book.owner && <p className="owner-badge">from {book.owner.username}</p>}
          <ProgressBar
            value={done ? 1 : (progress?.percentage ?? 0)}
            label={`${book.title} progress`}
          />
        </div>
      </div>

      <div className="segmented details__shelf" role="radiogroup" aria-label="Shelf">
        {STATUSES.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={status === option.value}
            className="segmented__option"
            onClick={() => void change(option.value)}
          >
            {status === option.value && (
              <motion.span
                layoutId={`shelf-${book.id}`}
                className="segmented__thumb"
                transition={spring}
              />
            )}
            <span className="segmented__label">{option.label}</span>
          </button>
        ))}
      </div>

      <RatingPicker book={book} onPatch={onPatch} />

      <dl className="details__facts">
        {facts.map(([term, value], index) => (
          <motion.div
            key={term}
            className="details__fact"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: 0.04 * index }}
          >
            <dt>{term}</dt>
            <dd>{value}</dd>
          </motion.div>
        ))}
      </dl>
      {!book.owner && <PrivateSwitch book={book} onPatch={onPatch} />}

      <div className="details__actions">
        {book.owner ? (
          returnLoan &&
          onReturn && (
            <ConfirmAction
              label="Return"
              confirmLabel="Yes, return"
              message={returnMessage(returnLoan)}
              className="button button--ghost"
              onConfirm={() => onReturn(returnLoan)}
            />
          )
        ) : (
          <button type="button" className="button button--ghost" onClick={onEdit}>
            Edit details
          </button>
        )}
        <motion.button
          type="button"
          className={`button ${done ? 'button--ghost' : 'button--success'}`}
          whileTap={press}
          transition={spring}
          disabled={pending !== null}
          onClick={() => void change(done ? 'READING' : 'DONE')}
        >
          {!done && <Icon name="check" size={16} />}
          {done ? 'Mark as unfinished' : 'Mark as finished'}
        </motion.button>
        {!inReader && (
          <motion.div whileTap={press} transition={spring}>
            <Link to={`/read/${book.id}`} state={{ book }} className="button button--primary">
              {progress ? 'Continue reading' : 'Start reading'}
            </Link>
          </motion.div>
        )}
      </div>
    </div>
  )
}

function BookForm({ book, onSave, onDelete }: DetailProps) {
  const [title, setTitle] = useState(book.title)
  const [author, setAuthor] = useState(book.author ?? '')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    try {
      await onSave(book, { title: title.trim(), author: author.trim() || null })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="book-form" onSubmit={save}>
      <p className="book-form__meta">
        {book.format} · {formatBytes(book.sizeBytes)}
      </p>
      <label className="field">
        <span className="field__label">Title</span>
        <input
          className="field__input"
          value={title}
          maxLength={500}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="field">
        <span className="field__label">Author</span>
        <input
          className="field__input"
          value={author}
          placeholder="Unknown"
          maxLength={500}
          onChange={(e) => setAuthor(e.target.value)}
        />
      </label>
      <div className="book-form__actions">
        <AnimatePresence mode="wait" initial={false}>
          {confirming ? (
            <motion.div
              key="confirm"
              className="book-form__confirm"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={quick}
            >
              <span>Removes the file and reading position from every device.</span>
              <motion.button
                type="button"
                className="button button--danger"
                whileTap={press}
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  await onDelete(book).finally(() => setBusy(false))
                }}
              >
                Delete for good
              </motion.button>
              <button type="button" className="link-button" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="actions"
              className="book-form__row"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={quick}
            >
              <button
                type="button"
                className="button button--ghost-danger"
                onClick={() => setConfirming(true)}
              >
                Delete book
              </button>
              <motion.button
                type="submit"
                className="button button--primary"
                whileTap={press}
                transition={spring}
                disabled={busy || !title.trim()}
              >
                Save
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </form>
  )
}
