import { motion } from 'motion/react'
import { SHELVES, type Shelf } from '../lib/library'
import { spring } from '../styles/motion'

const LABELS: Record<Shelf, string> = {
  ALL: 'All',
  READING: 'Reading',
  PLANNED: 'Planned',
  DONE: 'Done',
}

interface Props {
  value: Shelf
  counts: Record<Shelf, number>
  onChange: (shelf: Shelf) => void
}

export function ShelfTabs({ value, counts, onChange }: Props) {
  return (
    <div className="segmented shelf-tabs" role="tablist" aria-label="Shelves">
      {SHELVES.map((shelf) => (
        <button
          key={shelf}
          type="button"
          role="tab"
          aria-selected={value === shelf}
          className="segmented__option"
          onClick={() => onChange(shelf)}
        >
          {value === shelf && (
            <motion.span layoutId="shelf-tab" className="segmented__thumb" transition={spring} />
          )}
          <span className="segmented__label">{LABELS[shelf]}</span>{' '}
          <motion.span
            key={counts[shelf]}
            className="segmented__count"
            initial={{ y: -6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={spring}
          >
            {counts[shelf]}
          </motion.span>
        </button>
      ))}
    </div>
  )
}
