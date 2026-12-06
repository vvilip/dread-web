import { motion } from 'motion/react'
import { useState } from 'react'
import { Icon } from '../components/Icon'
import { press, spring } from '../styles/motion'
import { placeNear } from './placement'
import type { ReaderSelection } from './types'

const SIZE = { width: 136, height: 40 }

interface Props {
  selection: ReaderSelection
  onSave: (selection: ReaderSelection) => Promise<void>
}

export function QuoteSelectionAction({ selection, onSave }: Props) {
  const [busy, setBusy] = useState(false)
  const position = placeNear(selection.rect, SIZE, {
    width: window.innerWidth,
    height: window.innerHeight,
  })

  async function save() {
    setBusy(true)
    try {
      await onSave(selection)
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.button
      type="button"
      className="selection-action"
      style={position}
      initial={{ opacity: 0, y: 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
      transition={spring}
      whileTap={press}
      disabled={busy}
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => void save()}
    >
      <Icon name="quote" size={16} />
      Save quote
    </motion.button>
  )
}
