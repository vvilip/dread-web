import { motion } from 'motion/react'
import { coverStyle } from '../lib/coverStyle'
import type { CoverBook } from '../lib/types'
import { useSession } from '../state/session'
import { useCoverUrl } from '../state/covers'
import { softSpring } from '../styles/motion'

interface Props {
  book: CoverBook
  size?: 'tile' | 'hero'
  layout?: boolean
}

export function BookCover({ book, size = 'tile', layout = true }: Props) {
  const { client } = useSession()
  const url = useCoverUrl(client, book)
  const style = coverStyle(book.title)

  return (
    <motion.div
      layoutId={layout ? `cover-${book.id}` : undefined}
      transition={softSpring}
      className={`cover cover--${size}`}
      style={{ background: style.bg, color: style.ink }}
    >
      {url ? (
        <motion.img
          className="cover__image"
          src={url}
          alt=""
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        />
      ) : (
        <div className="cover__type" aria-hidden="true">
          <span className="cover__title">{book.title}</span>
          {book.author && <span className="cover__author">{book.author}</span>}
          <span className="cover__format">{book.format === 'EPUB' ? 'epub' : 'pdf'}</span>
        </div>
      )}
      <span className="cover__spine" aria-hidden="true" />
    </motion.div>
  )
}
