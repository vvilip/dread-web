import { motion } from 'motion/react'
import { Link } from 'react-router'
import type { Book } from '../lib/types'
import { press, spring } from '../styles/motion'
import { BookCover } from './BookCover'
import { Icon } from './Icon'
import { ProgressBar } from './ProgressBar'

interface Props {
  book: Book
  index: number
  onOptions: (book: Book) => void
}

export function BookTile({ book, index, onOptions }: Props) {
  const percentage = book.progress?.percentage ?? 0
  return (
    <motion.li
      className="tile"
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.16 } }}
      transition={{ ...spring, delay: Math.min(index, 12) * 0.03 }}
    >
      <motion.div className="tile__body" whileHover="hover" whileTap="tap" initial="rest">
        <motion.div variants={{ rest: { y: 0 }, hover: { y: -4 }, tap: press }} transition={spring}>
          <Link to={`/read/${book.id}`} state={{ book }} className="tile__link">
            <BookCover book={book} />
            <span className="tile__title">{book.title}</span>
            {book.author && <span className="tile__author">{book.author}</span>}
            {book.owner && <span className="owner-badge">from {book.owner.username}</span>}
          </Link>
        </motion.div>
        <motion.button
          type="button"
          className="tile__info"
          aria-label={`Details for ${book.title}`}
          onClick={() => onOptions(book)}
          variants={{ rest: { y: 0 }, hover: { y: -4 } }}
          whileHover={{ scale: 1.12 }}
          whileTap={{ scale: 0.9 }}
          transition={spring}
        >
          <Icon name="info" size={18} />
        </motion.button>
      </motion.div>
      <div className="tile__meta">
        {book.status === 'DONE' ? (
          <span className="tile__done">
            <Icon name="check" size={14} /> Finished
          </span>
        ) : percentage > 0 ? (
          <ProgressBar value={percentage} label={`${book.title} progress`} />
        ) : (
          <span className="tile__new">Not started</span>
        )}
        {book.private && (
          <span className="tile__private" role="img" aria-label="Private" title="Private">
            <Icon name="lock" size={12} />
          </span>
        )}
        {book.rating !== null && (
          <span className="tile__rating" aria-label={`Rated ${book.rating} of 5`}>
            <Icon name="star" size={12} /> {book.rating}
          </span>
        )}
      </div>
    </motion.li>
  )
}
