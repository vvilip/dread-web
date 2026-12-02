import { motion } from 'motion/react'
import { Link } from 'react-router'
import { relativeDay } from '../lib/dates'
import { describeLocation } from '../lib/locator'
import type { Book } from '../lib/types'
import { press, spring } from '../styles/motion'
import { BookCover } from './BookCover'
import { ProgressBar } from './ProgressBar'

export function ContinueHero({ book }: { book: Book }) {
  const progress = book.progress
  if (!progress) return null
  return (
    <motion.section
      className="hero"
      aria-label="Continue reading"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
    >
      <Link
        to={`/read/${book.id}`}
        state={{ book }}
        className="hero__link"
        aria-label={`Continue ${book.title} at ${describeLocation(progress)}`}
      >
        <motion.div
          className="hero__cover"
          whileHover={{ y: -6 }}
          whileTap={press}
          transition={spring}
        >
          <BookCover book={book} size="hero" layout={false} />
        </motion.div>
        <div className="hero__body">
          <p className="hero__kicker">
            Last read {relativeDay(progress.updatedAt)}
            {progress.device ? ` on ${progress.device}` : ''}
          </p>
          <h2 className="hero__title">{book.title}</h2>
          {book.author && <p className="hero__author">{book.author}</p>}
          <div className="hero__progress">
            <ProgressBar value={progress.percentage} label={`${book.title} progress`} />
            <span>{describeLocation(progress)}</span>
          </div>
        </div>
      </Link>
    </motion.section>
  )
}
