import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { QuoteDetails } from '../components/quotes/QuoteDetails'
import type { Quote } from '../lib/types'
import { spring } from '../styles/motion'
import { placeNear, type Box } from './placement'

const WIDTH = 320
const ESTIMATED_HEIGHT = 200

interface Props {
  quote: Quote
  anchor: Box
  onChange: (quote: Quote) => void
  onDelete: (id: string) => void
  onClose: () => void
}

export function QuotePopover({ quote, anchor, onChange, onDelete, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(ESTIMATED_HEIGHT)
  const width = Math.min(WIDTH, window.innerWidth - 24)
  const position = placeNear(
    anchor,
    { width, height },
    {
      width: window.innerWidth,
      height: window.innerHeight,
    },
  )

  useLayoutEffect(() => {
    const measured = root.current?.offsetHeight
    if (measured) setHeight(measured)
  }, [quote])

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onClose()
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <motion.div
      ref={root}
      role="dialog"
      aria-label="Quote"
      className="quote-popover quote"
      style={{ ...position, width }}
      initial={{ opacity: 0, y: -6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
      transition={spring}
    >
      <QuoteDetails quote={quote} onChange={onChange} onDelete={onDelete} />
    </motion.div>
  )
}
