import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { press, spring } from '../styles/motion'

interface Props {
  visible: boolean
  title: string
  author: string | null
  actions: ReactNode
  scrubber: ReactNode
}

export function ReaderChrome({ visible, title, author, actions, scrubber }: Props) {
  return (
    <AnimatePresence initial={false}>
      {visible && (
        <>
          <motion.header
            key="top"
            className="reader-bar reader-bar--top"
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -16, opacity: 0 }}
            transition={spring}
          >
            <motion.div whileTap={press}>
              <Link to="/" className="icon-button" aria-label="Back to library">
                <Icon name="back" />
              </Link>
            </motion.div>
            <div className="reader-bar__title">
              <h1>{title}</h1>
              {author && <p>{author}</p>}
            </div>
            <div className="reader-bar__actions">{actions}</div>
          </motion.header>
          <motion.footer
            key="bottom"
            className="reader-bar reader-bar--bottom"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={spring}
          >
            {scrubber}
          </motion.footer>
        </>
      )}
    </AnimatePresence>
  )
}
